import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { JobStatus, Prisma, ProposalStatus } from '@prisma/client';
import type { SaveSearchDto } from '../dto/marketplace.dto';

@Injectable()
export class MarketplaceRepository {
  constructor(private readonly db: PrismaService) {}

  async jobIdsWithResponseRateAtLeast(
    minimumRate: number,
    cutoff: Date,
    minimumSample: number,
  ) {
    const rows = await this.db.$queryRaw<Array<{ jobId: string }>>`
      WITH per_application AS (
        SELECT ha."id", ha."jobId",
          (
            ha."status" IN ('REVIEWING', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'HIRED', 'REJECTED')
            OR EXISTS (
              SELECT 1 FROM "ApplicationEvent" ae
              WHERE ae."applicationId" = ha."id"
                AND ae."fromStatus" = 'SUBMITTED'
                AND ae."toStatus" <> 'WITHDRAWN'
            )
          ) AS replied,
          (ha."status" = 'SUBMITTED' AND ha."createdAt" <= ${cutoff}) AS overdue
        FROM "HiringApplication" ha
        JOIN "Job" j ON j."id" = ha."jobId"
        WHERE j."status" = 'OPEN' AND j."category" = 'EMPLOYMENT'
      ), response_counts AS (
        SELECT "jobId",
          COUNT(*) FILTER (WHERE replied) AS replied,
          COUNT(*) FILTER (WHERE overdue) AS overdue
        FROM per_application
        WHERE replied OR overdue
        GROUP BY "jobId"
      )
      SELECT "jobId"
      FROM response_counts
      WHERE replied + overdue >= ${minimumSample}
        AND replied * 100 >= (replied + overdue) * ${minimumRate}
    `;
    return rows.map((row) => row.jobId);
  }

  async assertActiveSkills(names: string[]) {
    if (!names.length) return;
    const inactive = await this.db.skill.findMany({
      where: { name: { in: names }, isActive: false },
      select: { name: true },
    });
    if (inactive.length)
      throw new BadRequestException(
        `These skills are no longer available: ${inactive.map((skill) => skill.name).join(', ')}.`,
      );
  }

  async jobSummary(featuredLimit: number, employmentOnly = false) {
    const where: Prisma.JobWhereInput = {
      status: JobStatus.OPEN,
      ...(employmentOnly
        ? { category: 'EMPLOYMENT' as const, currency: 'VND' }
        : {}),
    };
    const [
      featuredJobs,
      openJobs,
      remoteJobs,
      organizations,
      standaloneClients,
    ] = await this.db.$transaction([
      this.db.job.findMany({
        where,
        include: {
          client: {
            select: {
              id: true,
              companyName: true,
              logoUrl: true,
              location: true,
              user: { select: { displayName: true } },
            },
          },
          organization: {
            select: {
              id: true,
              slug: true,
              name: true,
              description: true,
              website: true,
              logoUrl: true,
              industry: true,
              sizeBand: true,
              countryCode: true,
              verificationStatus: true,
            },
          },
          locations: {
            select: {
              id: true,
              countryCode: true,
              region: true,
              city: true,
              timezone: true,
              workArrangement: true,
              latitude: true,
              longitude: true,
            },
          },
          skills: { include: { skill: true } },
          _count: { select: { proposals: true } },
        },
        orderBy: [
          { publishedAt: { sort: 'desc', nulls: 'last' } },
          { createdAt: 'desc' },
        ],
        take: featuredLimit,
      }),
      this.db.job.count({ where }),
      this.db.job.count({ where: { ...where, isRemote: true } }),
      this.db.organization.count({ where: { jobs: { some: where } } }),
      this.db.clientProfile.count({
        where: { organizationId: null, jobs: { some: where } },
      }),
    ]);
    return {
      featuredJobs,
      totals: {
        openJobs,
        companies: organizations + standaloneClients,
        remoteJobs,
      },
    };
  }

  async listJobs(
    where: Prisma.JobWhereInput,
    page: number,
    limit: number,
    sortOrder: 'newest' | 'oldest' = 'newest',
  ) {
    const direction: Prisma.SortOrder = sortOrder === 'oldest' ? 'asc' : 'desc';
    const [items, total] = await this.db.$transaction([
      this.db.job.findMany({
        where,
        include: {
          client: {
            select: {
              id: true,
              companyName: true,
              logoUrl: true,
              location: true,
              user: { select: { displayName: true } },
            },
          },
          organization: {
            select: {
              id: true,
              slug: true,
              name: true,
              description: true,
              website: true,
              logoUrl: true,
              industry: true,
              sizeBand: true,
              countryCode: true,
              verificationStatus: true,
            },
          },
          locations: {
            select: {
              id: true,
              countryCode: true,
              region: true,
              city: true,
              timezone: true,
              workArrangement: true,
            },
          },
          skills: { include: { skill: true } },
          _count: { select: { proposals: true } },
        },
        orderBy: { createdAt: direction },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.job.count({ where }),
    ]);
    return { items, total };
  }

  async saveSearch(userId: string, input: SaveSearchDto) {
    const profile = await this.db.freelancerProfile.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: { id: true },
    });
    const { name, ...filters } = input;
    return this.db.savedSearch.upsert({
      where: { profileId_name: { profileId: profile.id, name } },
      create: { profileId: profile.id, name, ...filters },
      update: { ...filters, isActive: true },
      include: { skills: { include: { skill: true } } },
    });
  }

  async listSavedSearches(userId: string, employmentOnly = false) {
    const profile = await this.db.freelancerProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!profile) return [];
    return this.db.savedSearch.findMany({
      where: {
        profileId: profile.id,
        isActive: true,
        ...(employmentOnly
          ? { category: 'EMPLOYMENT' as const, currency: 'VND' }
          : {}),
      },
      include: { skills: { include: { skill: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  findClient(userId: string) {
    return this.db.clientProfile.findUnique({ where: { userId } });
  }

  findJob(id: string) {
    return this.db.job.findUnique({
      where: { id },
      include: {
        client: {
          select: {
            id: true,
            companyName: true,
            logoUrl: true,
            location: true,
            user: { select: { displayName: true } },
          },
        },
        organization: {
          select: {
            id: true,
            slug: true,
            name: true,
            description: true,
            website: true,
            logoUrl: true,
            industry: true,
            sizeBand: true,
            countryCode: true,
            verificationStatus: true,
          },
        },
        locations: {
          select: {
            id: true,
            countryCode: true,
            region: true,
            city: true,
            timezone: true,
            workArrangement: true,
            latitude: true,
            longitude: true,
          },
        },
        skills: { include: { skill: true } },
        _count: { select: { proposals: true, applications: true } },
      },
    });
  }

  findJobForOwner(id: string, userId: string) {
    return this.db.job.findFirst({
      where: { id, client: { userId } },
      include: { client: true },
    });
  }

  createJob(data: Parameters<PrismaService['job']['create']>[0]['data']) {
    return this.db.job.create({
      data,
      include: { skills: { include: { skill: true } } },
    });
  }

  async updateJob(
    id: string,
    userId: string,
    data: Prisma.JobUpdateInput,
    skills?: string[],
  ) {
    return this.db.$transaction(async (tx) => {
      const changed = await tx.job.updateMany({
        where: {
          id,
          client: { userId },
          status: { in: [JobStatus.DRAFT, JobStatus.OPEN] },
        },
        data,
      });
      if (!changed.count) return null;
      if (skills) {
        await tx.jobSkill.deleteMany({ where: { jobId: id } });
        for (const name of skills) {
          await tx.jobSkill.create({
            data: {
              job: { connect: { id } },
              skill: { connectOrCreate: { where: { name }, create: { name } } },
            },
          });
        }
      }
      return tx.job.findUnique({
        where: { id },
        include: { skills: { include: { skill: true } } },
      });
    });
  }

  transitionJob(
    id: string,
    userId: string,
    from: JobStatus[],
    to: JobStatus,
    changes: Prisma.JobUpdateManyMutationInput = {},
  ) {
    return this.db.job.updateMany({
      where: { id, client: { userId }, status: { in: from } },
      data: { ...changes, status: to },
    });
  }

  async cancelJob(id: string, userId: string) {
    return this.db.$transaction(async (tx) => {
      const updated = await tx.job.updateMany({
        where: {
          id,
          client: { userId },
          status: { in: [JobStatus.DRAFT, JobStatus.OPEN, JobStatus.PAUSED] },
          contracts: { none: {} },
        },
        data: { status: JobStatus.CANCELLED, closedAt: new Date() },
      });
      if (!updated.count) return updated;
      await tx.proposal.updateMany({
        where: {
          jobId: id,
          status: { in: [ProposalStatus.PENDING, ProposalStatus.SHORTLISTED] },
        },
        data: { status: ProposalStatus.DECLINED },
      });
      return updated;
    });
  }

  findProposals(jobId: string) {
    return this.db.proposal.findMany({
      where: { jobId },
      include: {
        freelancer: { include: { skills: { include: { skill: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
