import { isMobileApiSurface } from '../../../common/api-surface-context';
import { Injectable } from '@nestjs/common';
import { AiTaskStatus, AiTaskType, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { AiChatRepository } from './ai-chat.repository';

@Injectable()
export class AiRepository extends AiChatRepository {
  constructor(db: PrismaService) {
    super(db);
  }

  findFreelancer(userId: string, includeResume = false) {
    return this.db.freelancerProfile.findUniqueOrThrow({
      where: { userId },
      include: {
        skills: { include: { skill: true } },
        ...(includeResume
          ? {
              resumes: { orderBy: { createdAt: 'desc' as const }, take: 1 },
              portfolio: {
                orderBy: { sortOrder: 'asc' as const },
                take: 20,
                select: { title: true, description: true, skills: true },
              },
            }
          : {}),
      },
    });
  }

  findClientProfile(userId: string) {
    return this.db.clientProfile.findUnique({ where: { userId } });
  }

  findResume(userId: string, resumeId: string) {
    return this.db.resume.findFirst({
      where: { id: resumeId, profile: { userId } },
    });
  }

  async deleteResume(userId: string, resumeId: string) {
    const resume = await this.db.resume.findFirst({
      where: { id: resumeId, profile: { userId } },
      select: { id: true },
    });
    if (!resume) return false;
    await this.db.$transaction(async (tx) => {
      await tx.aiAnalysis.deleteMany({ where: { userId, resumeId } });
      await tx.resume.delete({ where: { id: resumeId } });
    });
    return true;
  }

  createResume(input: {
    profileId: string;
    fileName: string;
    objectKey: string;
    mimeType: string;
    extractedText: string;
  }) {
    return this.db.resume.create({
      data: input,
      select: { id: true, fileName: true, createdAt: true },
    });
  }

  findOpenJobs(
    userId: string,
    profileId: string,
    category: 'FREELANCE' | 'EMPLOYMENT' | 'ALL',
  ) {
    return this.db.job.findMany({
      where: {
        status: 'OPEN',
        ...(category === 'ALL' ? {} : { category }),
        ...(isMobileApiSurface() ? { currency: 'VND' } : {}),
        client: { userId: { not: userId } },
        proposals: { none: { freelancerProfileId: profileId } },
        applications: { none: { applicantUserId: userId } },
      },
      include: {
        skills: { include: { skill: true } },
        client: { select: { companyName: true } },
        organization: { select: { industry: true, countryCode: true } },
        locations: {
          select: {
            city: true,
            region: true,
            countryCode: true,
            workArrangement: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  findOpenJobsByIds(ids: string[]) {
    return this.db.job.findMany({
      where: { id: { in: ids }, status: 'OPEN' },
      include: {
        skills: { include: { skill: true } },
        client: { select: { companyName: true } },
      },
    });
  }

  createAnalysis(input: {
    userId: string;
    task: AiTaskType;
    resumeId?: string;
    inputSummary: string;
  }) {
    return this.db.aiAnalysis.create({
      data: {
        ...input,
        inputSummary: input.inputSummary.slice(0, 500),
        status: AiTaskStatus.PENDING,
      },
    });
  }

  updateAnalysis(id: string, result: unknown) {
    return this.db.aiAnalysis.update({
      where: { id },
      data: {
        result: result as Prisma.InputJsonValue,
        originalResult: result as Prisma.InputJsonValue,
        status: AiTaskStatus.COMPLETED,
        error: null,
      },
    });
  }

  failAnalysis(id: string, error: unknown) {
    return this.db.aiAnalysis.update({
      where: { id },
      data: {
        status: AiTaskStatus.FAILED,
        error:
          error instanceof Error
            ? error.message.slice(0, 1000)
            : 'AI task failed',
      },
    });
  }

  findAnalysis(userId: string, id: string) {
    return this.db.aiAnalysis.findFirst({ where: { id, userId } });
  }

  findRecentJobMatches(userId: string, since: Date) {
    return this.db.aiAnalysis.findMany({
      where: {
        userId,
        task: AiTaskType.JOB_MATCH,
        status: AiTaskStatus.COMPLETED,
        createdAt: { gte: since },
      },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: { originalResult: true },
    });
  }

  saveEditedResult(id: string, result: Prisma.InputJsonValue) {
    return this.db.aiAnalysis.update({ where: { id }, data: { result } });
  }

  history(userId: string, page: number, limit: number) {
    return this.db.$transaction(async (tx) => {
      const where = { userId };
      const [items, total] = await Promise.all([
        tx.aiAnalysis.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        tx.aiAnalysis.count({ where }),
      ]);
      return { items, page, limit, total, pages: Math.ceil(total / limit) };
    });
  }

  createRoadmap(userId: string, title: string, items: Prisma.InputJsonValue) {
    return this.db.learningRoadmap.create({ data: { userId, title, items } });
  }

  listRoadmaps(userId: string) {
    return this.db.learningRoadmap.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  updateRoadmapItems(userId: string, id: string, items: Prisma.InputJsonValue) {
    return this.db.learningRoadmap.updateMany({
      where: { id, userId },
      data: { items },
    });
  }

  findInterview(userId: string, id: string) {
    return this.db.aiInterviewSession.findFirst({ where: { id, userId } });
  }

  createInterview(
    userId: string,
    targetRole: string,
    questions: Prisma.InputJsonValue,
  ) {
    return this.db.aiInterviewSession.create({
      data: { userId, targetRole, questions },
    });
  }

  addInterviewAnswer(
    userId: string,
    id: string,
    questionIndex: number,
    answer: string,
  ) {
    return this.db.$transaction(async (tx) => {
      const session = await tx.aiInterviewSession.findFirst({
        where: { id, userId },
      });
      if (!session || session.status !== 'IN_PROGRESS') return null;
      const answers = Array.isArray(session.answers)
        ? ([...session.answers] as Array<Record<string, unknown>>)
        : [];
      const prior = answers.findIndex(
        (entry) => entry.questionIndex === questionIndex,
      );
      const value = {
        questionIndex,
        answer: answer.slice(0, 8000),
        updatedAt: new Date().toISOString(),
      };
      if (prior >= 0) answers[prior] = value;
      else answers.push(value);
      return tx.aiInterviewSession.update({
        where: { id },
        data: { answers: answers as Prisma.InputJsonValue },
      });
    });
  }

  completeInterview(
    userId: string,
    id: string,
    feedback: Prisma.InputJsonValue,
  ) {
    return this.db.aiInterviewSession.updateMany({
      where: { id, userId, status: 'IN_PROGRESS' },
      data: { status: 'COMPLETED', feedback },
    });
  }

  findConsent(userId: string) {
    return this.db.aiConsent.findUnique({ where: { userId } });
  }

  saveConsent(userId: string, version: string) {
    return this.db.aiConsent.upsert({
      where: { userId },
      create: { userId, version, consentedAt: new Date(), revokedAt: null },
      update: { version, consentedAt: new Date(), revokedAt: null },
    });
  }

  revokeConsent(userId: string) {
    return this.db.$transaction(async (tx) => {
      const result = await tx.aiConsent.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.aiChatConversation.deleteMany({ where: { userId } });
      return result;
    });
  }

  async reserveDailyQuota(userId: string, limit: number) {
    const day = new Date().toISOString().slice(0, 10);
    const rows = await this.db.$queryRaw<Array<{ count: number }>>`
      INSERT INTO "AiDailyUsage" ("id", "userId", "usageDate", "count", "updatedAt")
      VALUES (${randomUUID()}::uuid, ${userId}::uuid, ${day}::date, 1, NOW())
      ON CONFLICT ("userId", "usageDate") DO UPDATE
      SET "count" = "AiDailyUsage"."count" + 1, "updatedAt" = NOW()
      WHERE "AiDailyUsage"."count" < ${limit}
      RETURNING "count"
    `;
    return rows.length > 0;
  }

  async personalData(userId: string) {
    const resumes = await this.db.resume.findMany({
      where: { profile: { userId } },
      select: { id: true, objectKey: true },
    });
    return resumes;
  }

  deletePersonalData(userId: string, resumeIds: string[]) {
    return this.db.$transaction(async (tx) => {
      if (resumeIds.length)
        await tx.aiAnalysis.deleteMany({
          where: { userId, resumeId: { in: resumeIds } },
        });
      await tx.aiAnalysis.deleteMany({ where: { userId } });
      await tx.learningRoadmap.deleteMany({ where: { userId } });
      await tx.aiInterviewSession.deleteMany({ where: { userId } });
      await tx.resume.deleteMany({ where: { id: { in: resumeIds } } });
      await tx.aiDailyUsage.deleteMany({ where: { userId } });
      await tx.aiChatConversation.deleteMany({ where: { userId } });
      await tx.aiChatRateLimit.deleteMany({ where: { userId } });
      await tx.aiConsent.deleteMany({ where: { userId } });
    });
  }
}
