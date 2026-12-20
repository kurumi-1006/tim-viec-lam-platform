import { isMobileApiSurface } from '../../../../../src/common/api-surface-context';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

const CHAT_STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'you',
  'your',
  'job',
  'jobs',
  'work',
  'viec',
  'lam',
  'tim',
  'tuyen',
  'dung',
  'cho',
  'toi',
  'minh',
  'cua',
  'mot',
  'nhung',
  'cac',
  'co',
  'gi',
  'nao',
  'la',
  'phu',
  'hop',
  'voi',
  'ky',
  'nang',
  'skill',
  'skills',
  'match',
  'fit',
  'please',
  'find',
  'open',
  'show',
  'help',
  'about',
  'how',
  'what',
]);

@Injectable()
export class AiChatContextRepository {
  constructor(protected readonly db: PrismaService) {}

  async candidateChatContext(userId: string, query: string) {
    const profile = await this.db.freelancerProfile.findUnique({
      where: { userId },
      select: {
        headline: true,
        bio: true,
        skills: { select: { skill: { select: { name: true } }, level: true } },
      },
    });
    const skillNames = profile?.skills.map((item) => item.skill.name) ?? [];
    const jobs = (await this.findAssistantJobs(query, 6, skillNames)).map(
      (job) => ({
        ...job,
        description: job.description.slice(0, 1200),
      }),
    );
    const applicationStats = await this.db.hiringApplication.groupBy({
      by: ['status'],
      where: { applicantUserId: userId },
      _count: { _all: true },
    });
    return {
      profile: profile
        ? {
            headline: profile.headline,
            bio: profile.bio.slice(0, 1000),
            skills: profile.skills.map((item) => ({
              name: item.skill.name,
              level: item.level,
            })),
          }
        : null,
      applicationStats: applicationStats.map((item) => ({
        status: item.status,
        count: item._count._all,
      })),
      jobs,
    };
  }

  async clientChatContext(userId: string, query: string) {
    const client = await this.db.clientProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        companyName: true,
        description: true,
      },
    });
    const recentJobs = client
      ? await this.db.job.findMany({
          where: {
            clientProfileId: client.id,
            ...(isMobileApiSurface()
              ? { category: 'EMPLOYMENT' as const }
              : {}),
          },
          orderBy: { updatedAt: 'desc' },
          take: 8,
          select: {
            id: true,
            title: true,
            status: true,
            category: true,
            location: true,
            isRemote: true,
            _count: { select: { applications: true } },
          },
        })
      : [];
    const jobs = recentJobs.map((job) => ({
      id: job.id,
      title: job.title,
      status: job.status,
      category: job.category,
      location: job.location,
      isRemote: job.isRemote,
      applicationCount: job._count.applications,
    }));
    return {
      company: client
        ? {
            name: client.companyName,
            description: client.description.slice(0, 1000),
          }
        : null,
      jobs,
      query: query.slice(0, 200),
    };
  }

  private findAssistantJobs(
    query: string,
    limit: number,
    profileSkills: string[] = [],
  ) {
    const normalize = (value: string) =>
      value
        .toLocaleLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');
    const tokens =
      normalize(query)
        .match(/[a-z0-9+#.]{3,}/g)
        ?.filter((token) => !CHAT_STOP_WORDS.has(token))
        .slice(0, 4) ?? [];
    const skills = profileSkills
      .map(normalize)
      .filter((skill) => skill.length >= 2)
      .slice(0, 6);
    const terms = [...new Set([...tokens, ...skills])];
    const where: Prisma.JobWhereInput = {
      status: 'OPEN',
      ...(isMobileApiSurface()
        ? { category: 'EMPLOYMENT' as const, currency: 'VND' }
        : {}),
      ...(terms.length
        ? {
            OR: terms.flatMap((token) => [
              { title: { contains: token, mode: 'insensitive' as const } },
              {
                description: { contains: token, mode: 'insensitive' as const },
              },
              {
                skills: {
                  some: {
                    skill: {
                      name: { contains: token, mode: 'insensitive' as const },
                    },
                  },
                },
              },
            ]),
          }
        : {}),
    };
    return this.db.job.findMany({
      where,
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      take: limit,
      select: {
        id: true,
        title: true,
        description: true,
        type: true,
        category: true,
        budgetMin: true,
        budgetMax: true,
        salaryMin: true,
        salaryMax: true,
        currency: true,
        location: true,
        isRemote: true,
        skills: { select: { skill: { select: { name: true } } } },
        client: { select: { companyName: true } },
      },
    });
  }
}
