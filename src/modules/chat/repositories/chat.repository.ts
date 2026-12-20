import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

@Injectable()
export class ChatRepository {
  constructor(private readonly db: PrismaService) {}

  async listForUser(userId: string, page: number, limit: number) {
    const where = {
      OR: [{ clientUserId: userId }, { freelancerUserId: userId }],
    };
    const [items, total] = await this.db.$transaction([
      this.db.conversation.findMany({
        where,
        include: {
          contract: { include: { job: true } },
          messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.conversation.count({ where }),
    ]);
    return { items, page, limit, total, pages: Math.ceil(total / limit) };
  }

  findConversation(id: string) {
    return this.db.conversation.findUnique({ where: { id } });
  }

  async listMessages(conversationId: string, page: number, limit: number) {
    const where = { conversationId };
    const [items, total] = await this.db.$transaction([
      this.db.message.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.message.count({ where }),
    ]);
    return {
      items: items.reverse(),
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    };
  }

  async createMessage(
    conversationId: string,
    senderId: string,
    body: string,
    idempotencyKey?: string,
  ) {
    try {
      const message = await this.db.message.create({
        data: { conversationId, senderId, body, idempotencyKey },
      });
      return { message, created: true };
    } catch (error) {
      if (!idempotencyKey || (error as { code?: string }).code !== 'P2002')
        throw error;
      const message = await this.db.message.findUnique({
        where: { idempotencyKey },
      });
      if (!message) throw error;
      if (
        message.conversationId !== conversationId ||
        message.senderId !== senderId ||
        message.body !== body
      )
        throw new ConflictException(
          'This idempotency key was already used for a different message.',
        );
      return { message, created: false };
    }
  }
}
