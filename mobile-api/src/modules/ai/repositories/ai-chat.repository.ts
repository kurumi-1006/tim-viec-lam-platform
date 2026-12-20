import { ConflictException, Injectable } from '@nestjs/common';
import {
  AccountMode,
  AiChatAnswerSource,
  AiChatFeedback,
  AiChatMessageRole,
  Prisma,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { AiChatContextRepository } from './ai-chat-context.repository';



@Injectable()
export class AiChatRepository extends AiChatContextRepository {
  constructor(db: PrismaService) { super(db); }

  async createChatConversation(
    userId: string,
    mode: AccountMode,
    locale: 'vi' | 'en',
  ) {
    return this.db.aiChatConversation.create({
      data: {
        userId,
        mode,
        title: locale === 'en' ? 'New conversation' : 'Cuộc trò chuyện mới',
      },
      select: {
        id: true,
        mode: true,
        title: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  listChatConversations(userId: string, mode: AccountMode) {
    return this.db.aiChatConversation.findMany({
      where: { userId, mode },
      orderBy: { updatedAt: 'desc' },
      take: 50,
      select: {
        id: true,
        mode: true,
        title: true,
        createdAt: true,
        updatedAt: true,
        messages: {
          orderBy: { sequence: 'desc' },
          take: 1,
          select: { body: true, role: true, createdAt: true },
        },
      },
    });
  }

  findChatConversation(userId: string, id: string, mode?: AccountMode) {
    return this.db.aiChatConversation.findFirst({
      where: { id, userId, ...(mode ? { mode } : {}) },
    });
  }

  async listChatMessages(userId: string, conversationId: string) {
    const conversation = await this.db.aiChatConversation.findFirst({
      where: { id: conversationId, userId },
      select: { id: true },
    });
    if (!conversation) return null;
    const items = await this.db.aiChatMessage.findMany({
      where: { conversationId },
      orderBy: { sequence: 'desc' },
      take: 100,
    });
    return items.reverse();
  }

  deleteChatConversation(userId: string, id: string) {
    return this.db.aiChatConversation.deleteMany({ where: { id, userId } });
  }

  private async reserveChatRate(tx: Prisma.TransactionClient, userId: string) {
    const windowMs = 10 * 60 * 1000;
    const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
    const rows = await tx.$queryRaw<Array<{ count: number }>>`
      INSERT INTO "AiChatRateLimit" ("id", "userId", "windowStart", "count", "updatedAt")
      VALUES (${randomUUID()}::uuid, ${userId}::uuid, ${windowStart}, 1, NOW())
      ON CONFLICT ("userId") DO UPDATE
      SET "windowStart" = EXCLUDED."windowStart",
          "count" = CASE
            WHEN "AiChatRateLimit"."windowStart" = EXCLUDED."windowStart"
              THEN "AiChatRateLimit"."count" + 1
            ELSE 1
          END,
          "updatedAt" = NOW()
      WHERE "AiChatRateLimit"."windowStart" <> EXCLUDED."windowStart"
         OR "AiChatRateLimit"."count" < 20
      RETURNING "count"
    `;
    return rows.length > 0;
  }

  async beginChatTurn(
    userId: string,
    conversationId: string,
    mode: AccountMode,
    body: string,
  ) {
    return this.db.$transaction(async (tx) => {
      const now = new Date();
      const generationLock = new Date(now.getTime() + 90_000);
      const lock = await tx.aiChatConversation.updateMany({
        where: {
          id: conversationId,
          userId,
          mode,
          OR: [
            { generationLockedUntil: null },
            { generationLockedUntil: { lt: now } },
          ],
        },
        data: { generationLockedUntil: generationLock },
      });
      if (!lock.count) {
        const owned = await tx.aiChatConversation.findFirst({
          where: { id: conversationId, userId, mode },
          select: { id: true },
        });
        return { status: owned ? ('busy' as const) : ('not_found' as const) };
      }

      const conversation = await tx.aiChatConversation.findUniqueOrThrow({
        where: { id: conversationId },
      });
      if (!(await this.reserveChatRate(tx, userId))) {
        await tx.aiChatConversation.update({
          where: { id: conversationId },
          data: { generationLockedUntil: null },
        });
        return { status: 'rate_limited' as const };
      }

      const title =
        conversation.nextSequence === 1
          ? body.trim().replace(/\s+/g, ' ').slice(0, 70)
          : conversation.title;
      const userMessage = await tx.aiChatMessage.create({
        data: {
          conversationId,
          sequence: conversation.nextSequence,
          role: AiChatMessageRole.USER,
          body,
        },
      });
      await tx.aiChatConversation.update({
        where: { id: conversationId },
        data: {
          nextSequence: { increment: 1 },
          title,
          updatedAt: now,
        },
      });
      return {
        status: 'ok' as const,
        conversation,
        userMessage,
        generationLock,
      };
    });
  }

  async beginEditedChatTurn(
    userId: string,
    conversationId: string,
    messageId: string,
    body: string,
  ) {
    return this.db.$transaction(async (tx) => {
      const now = new Date();
      const generationLock = new Date(now.getTime() + 90_000);
      const lock = await tx.aiChatConversation.updateMany({
        where: {
          id: conversationId,
          userId,
          OR: [
            { generationLockedUntil: null },
            { generationLockedUntil: { lt: now } },
          ],
        },
        data: { generationLockedUntil: generationLock },
      });
      if (!lock.count) return { status: 'busy' as const };
      const conversation = await tx.aiChatConversation.findUniqueOrThrow({
        where: { id: conversationId },
      });
      const message = await tx.aiChatMessage.findFirst({
        where: {
          id: messageId,
          conversationId,
          role: AiChatMessageRole.USER,
        },
      });
      if (!message) {
        await tx.aiChatConversation.update({
          where: { id: conversationId },
          data: { generationLockedUntil: null },
        });
        return { status: 'not_found' as const };
      }
      if (!(await this.reserveChatRate(tx, userId))) {
        await tx.aiChatConversation.update({
          where: { id: conversationId },
          data: { generationLockedUntil: null },
        });
        return { status: 'rate_limited' as const };
      }
      await tx.aiChatMessage.deleteMany({
        where: { conversationId, sequence: { gt: message.sequence } },
      });
      const userMessage = await tx.aiChatMessage.update({
        where: { id: message.id },
        data: { body, feedback: null },
      });
      await tx.aiChatConversation.update({
        where: { id: conversationId },
        data: {
          title:
            message.sequence === 1
              ? body.trim().replace(/\s+/g, ' ').slice(0, 70)
              : conversation.title,
          nextSequence: message.sequence + 1,
          updatedAt: now,
        },
      });
      return {
        status: 'ok' as const,
        conversation,
        userMessage,
        generationLock,
      };
    });
  }

  async beginRetryChatTurn(userId: string, conversationId: string) {
    return this.db.$transaction(async (tx) => {
      const now = new Date();
      const generationLock = new Date(now.getTime() + 90_000);
      const lock = await tx.aiChatConversation.updateMany({
        where: {
          id: conversationId,
          userId,
          OR: [
            { generationLockedUntil: null },
            { generationLockedUntil: { lt: now } },
          ],
        },
        data: { generationLockedUntil: generationLock },
      });
      if (!lock.count) return { status: 'busy' as const };
      const conversation = await tx.aiChatConversation.findUniqueOrThrow({
        where: { id: conversationId },
      });
      const userMessage = await tx.aiChatMessage.findFirst({
        where: { conversationId, role: AiChatMessageRole.USER },
        orderBy: { sequence: 'desc' },
      });
      if (!userMessage) {
        await tx.aiChatConversation.update({
          where: { id: conversationId },
          data: { generationLockedUntil: null },
        });
        return { status: 'not_found' as const };
      }
      if (!(await this.reserveChatRate(tx, userId))) {
        await tx.aiChatConversation.update({
          where: { id: conversationId },
          data: { generationLockedUntil: null },
        });
        return { status: 'rate_limited' as const };
      }
      await tx.aiChatMessage.deleteMany({
        where: { conversationId, sequence: { gt: userMessage.sequence } },
      });
      await tx.aiChatConversation.update({
        where: { id: conversationId },
        data: { nextSequence: userMessage.sequence + 1, updatedAt: now },
      });
      return {
        status: 'ok' as const,
        conversation,
        userMessage,
        generationLock,
      };
    });
  }

  async completeChatTurn(
    conversationId: string,
    generationLock: Date,
    body: string,
    metadata: {
      source: AiChatAnswerSource;
      suggestions: string[];
      relatedJobs: unknown[];
    },
  ) {
    return this.db.$transaction(async (tx) => {
      const lock = await tx.aiChatConversation.updateMany({
        where: { id: conversationId, generationLockedUntil: generationLock },
        data: { generationLockedUntil: null },
      });
      if (!lock.count)
        throw new ConflictException('The AI chat generation lease expired.');
      const conversation = await tx.aiChatConversation.findUniqueOrThrow({
        where: { id: conversationId },
      });
      const message = await tx.aiChatMessage.create({
        data: {
          conversationId,
          sequence: conversation.nextSequence,
          role: AiChatMessageRole.ASSISTANT,
          body,
          source: metadata.source,
          suggestions: metadata.suggestions,
          relatedJobs: metadata.relatedJobs as Prisma.InputJsonValue,
        },
      });
      await tx.aiChatConversation.update({
        where: { id: conversationId },
        data: {
          nextSequence: { increment: 1 },
          updatedAt: new Date(),
        },
      });
      return message;
    });
  }

  releaseChatTurn(conversationId: string, generationLock: Date) {
    return this.db.aiChatConversation.updateMany({
      where: { id: conversationId, generationLockedUntil: generationLock },
      data: { generationLockedUntil: null },
    });
  }

  setChatFeedback(userId: string, messageId: string, feedback: AiChatFeedback) {
    return this.db.aiChatMessage.updateMany({
      where: {
        id: messageId,
        role: AiChatMessageRole.ASSISTANT,
        conversation: { userId },
      },
      data: { feedback },
    });
  }

}
