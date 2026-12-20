import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AccountClosureStatus,
  AccountMode,
  AccountStatus,
  CompanyVerificationStatus,
  JobStatus,
  LearningPathSource,
  LearningPathStatus,
  LedgerStatus,
  PaymentStatus,
  Prisma,
  ReportStatus,
  ReportTargetType,
} from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  AdminCompanyStatusDto,
  AdminDateRangeDto,
  AdminJobFiltersDto,
  AdminListQueryDto,
  AdminReasonDto,
  CreateLearningPathDto,
  CreateLearningResourceDto,
  CreateOccupationDto,
  CreateSkillAliasDto,
  CreateSkillDto,
  ModerateJobDto,
  UpdateAdminAccountStatusDto,
  UpdateOccupationSkillsDto,
  UpdateAdminReportDto,
  UpdateLearningPathDto,
  UpdateLearningResourceDto,
  UpdateOccupationDto,
  UpdateSkillDto,
  VerifyCompanyDto,
  LearningPathStepDto,
} from './admin.dto';
import { AdminServiceBase, type Page } from './admin.service-base';
import { AdminCatalogService } from './admin-catalog.service';
import { AdminAnalyticsService } from './admin-analytics.service';

@Injectable()
export class AdminService extends AdminServiceBase {
  constructor(db: PrismaService, private readonly catalog: AdminCatalogService, private readonly analytics: AdminAnalyticsService) { super(db); }

  overview(...args: Parameters<AdminAnalyticsService['overview']>) {
    return this.analytics.overview(...args);
  }
  skills(...args: Parameters<AdminCatalogService['skills']>) { return this.catalog.skills(...args); }
  createSkill(...args: Parameters<AdminCatalogService['createSkill']>) { return this.catalog.createSkill(...args); }
  updateSkill(...args: Parameters<AdminCatalogService['updateSkill']>) { return this.catalog.updateSkill(...args); }
  createSkillAlias(...args: Parameters<AdminCatalogService['createSkillAlias']>) { return this.catalog.createSkillAlias(...args); }
  deleteSkillAlias(...args: Parameters<AdminCatalogService['deleteSkillAlias']>) { return this.catalog.deleteSkillAlias(...args); }
  occupations(...args: Parameters<AdminCatalogService['occupations']>) { return this.catalog.occupations(...args); }
  createOccupation(...args: Parameters<AdminCatalogService['createOccupation']>) { return this.catalog.createOccupation(...args); }
  updateOccupation(...args: Parameters<AdminCatalogService['updateOccupation']>) { return this.catalog.updateOccupation(...args); }
  updateOccupationSkills(...args: Parameters<AdminCatalogService['updateOccupationSkills']>) { return this.catalog.updateOccupationSkills(...args); }
  learningPaths(...args: Parameters<AdminCatalogService['learningPaths']>) { return this.catalog.learningPaths(...args); }
  updateLearningPath(...args: Parameters<AdminCatalogService['updateLearningPath']>) { return this.catalog.updateLearningPath(...args); }
  createLearningPath(...args: Parameters<AdminCatalogService['createLearningPath']>) { return this.catalog.createLearningPath(...args); }
  createLearningResource(...args: Parameters<AdminCatalogService['createLearningResource']>) { return this.catalog.createLearningResource(...args); }
  learningResources(...args: Parameters<AdminCatalogService['learningResources']>) { return this.catalog.learningResources(...args); }
  updateLearningResource(...args: Parameters<AdminCatalogService['updateLearningResource']>) { return this.catalog.updateLearningResource(...args); }
  async jobs(
    userId: string,
    query: AdminJobFiltersDto,
  ): Promise<Page<unknown>> {
    await this.assertAdmin(userId);
    const q = query.q?.trim();
    const status = this.enumFilter(query.status, Object.values(JobStatus));
    const where: Prisma.JobWhereInput = {
      ...(status ? { status: status as JobStatus } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
              {
                client: {
                  is: { companyName: { contains: q, mode: 'insensitive' } },
                },
              },
              {
                client: {
                  is: {
                    user: {
                      is: { email: { contains: q, mode: 'insensitive' } },
                    },
                  },
                },
              },
            ],
          }
        : {}),
      ...this.createdAtFilter(query),
    };
    const [items, total] = await this.db.$transaction([
      this.db.job.findMany({
        where,
        select: {
          id: true,
          title: true,
          category: true,
          type: true,
          status: true,
          location: true,
          isRemote: true,
          createdAt: true,
          publishedAt: true,
          client: {
            select: {
              companyName: true,
              user: { select: { id: true, email: true, displayName: true } },
            },
          },
          _count: {
            select: { applications: true, proposals: true, contracts: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.job.count({ where }),
    ]);
    return this.page(items, query, total);
  }

  async job(userId: string, id: string) {
    await this.assertAdmin(userId);
    const job = await this.db.job.findUnique({
      where: { id },
      include: {
        client: {
          select: {
            companyName: true,
            user: { select: { id: true, displayName: true, email: true } },
          },
        },
        skills: {
          include: {
            skill: { select: { id: true, name: true, isActive: true } },
          },
        },
        statusEvents: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: { actor: { select: { id: true, displayName: true } } },
        },
        _count: {
          select: { applications: true, proposals: true, contracts: true },
        },
      },
    });
    if (!job) throw new NotFoundException('Job not found.');
    return job;
  }

  async moderateJob(userId: string, id: string, dto: ModerateJobDto) {
    await this.assertAdmin(userId);
    return this.db.$transaction(async (tx) => {
      const before = await tx.job.findUnique({
        where: { id },
        select: { id: true, status: true, publishedAt: true },
      });
      if (!before) throw new NotFoundException('Job not found.');
      if (before.status === dto.status)
        throw new ConflictException('Job already has this status.');
      const allowedSourceStatuses: JobStatus[] =
        dto.status === JobStatus.OPEN
          ? [
              JobStatus.DRAFT,
              JobStatus.PAUSED,
              JobStatus.EXPIRED,
              JobStatus.CANCELLED,
            ]
          : [
              JobStatus.DRAFT,
              JobStatus.OPEN,
              JobStatus.PAUSED,
              JobStatus.EXPIRED,
            ];
      if (!allowedSourceStatuses.includes(before.status))
        throw new ConflictException(
          'This job cannot be moderated from its current status.',
        );
      if (
        dto.status === JobStatus.OPEN &&
        before.status === JobStatus.CANCELLED &&
        (await tx.contract.count({ where: { jobId: id } })) > 0
      ) {
        throw new ConflictException(
          'A cancelled job with contract history cannot be reopened.',
        );
      }
      const changed = await tx.job.updateMany({
        where: { id, status: before.status },
        data: {
          status: dto.status,
          ...(dto.status === JobStatus.OPEN
            ? { publishedAt: before.publishedAt ?? new Date(), closedAt: null }
            : { closedAt: new Date() }),
        },
      });
      if (!changed.count)
        throw new ConflictException(
          'Job changed while you were reviewing it. Refresh and try again.',
        );
      const updated = await tx.job.findUniqueOrThrow({ where: { id } });
      await tx.jobStatusEvent.create({
        data: {
          jobId: id,
          actorUserId: userId,
          fromStatus: before.status,
          toStatus: dto.status,
          reason: dto.reason.trim(),
        },
      });
      await this.audit(tx, {
        actorUserId: userId,
        action: dto.status === JobStatus.OPEN ? 'JOB_REOPENED' : 'JOB_REMOVED',
        entityType: 'Job',
        entityId: id,
        reason: dto.reason,
        before: { status: before.status },
        after: { status: dto.status },
      });
      return updated;
    });
  }

  async users(
    userId: string,
    query: AdminListQueryDto,
  ): Promise<Page<unknown>> {
    await this.assertAdmin(userId);
    const q = query.q?.trim();
    const status = this.enumFilter(query.status, Object.values(AccountStatus));
    const mode = this.enumFilter(query.type, Object.values(AccountMode));
    const where: Prisma.UserWhereInput = {
      ...(status ? { accountStatus: status as AccountStatus } : {}),
      ...(mode ? { activeMode: mode as AccountMode } : {}),
      ...(q
        ? {
            OR: [
              { displayName: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
              {
                client: {
                  is: { companyName: { contains: q, mode: 'insensitive' } },
                },
              },
            ],
          }
        : {}),
      ...this.createdAtFilter(query),
    };
    const [items, total] = await this.db.$transaction([
      this.db.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          displayName: true,
          activeMode: true,
          accountStatus: true,
          isAdmin: true,
          createdAt: true,
          client: { select: { companyName: true, verificationStatus: true } },
          freelancer: { select: { headline: true, location: true } },
          _count: { select: { applications: true, jobsCreated: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.user.count({ where }),
    ]);
    return this.page(items, query, total);
  }

  async user(userId: string, id: string) {
    await this.assertAdmin(userId);
    const target = await this.db.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        displayName: true,
        activeMode: true,
        accountStatus: true,
        isAdmin: true,
        createdAt: true,
        updatedAt: true,
        client: {
          select: {
            id: true,
            companyName: true,
            verificationStatus: true,
            location: true,
            website: true,
          },
        },
        freelancer: {
          select: {
            id: true,
            headline: true,
            location: true,
            hourlyRate: true,
            skills: { select: { skill: { select: { name: true } } } },
          },
        },
        accountClosureRequest: {
          select: {
            status: true,
            requestedAt: true,
            attempts: true,
            nextAttemptAt: true,
          },
        },
        _count: {
          select: { applications: true, jobsCreated: true, reportsMade: true },
        },
      },
    });
    if (!target) throw new NotFoundException('User not found.');
    return target;
  }

  async updateUserStatus(
    userId: string,
    id: string,
    dto: UpdateAdminAccountStatusDto,
  ) {
    await this.assertAdmin(userId);
    if (id === userId)
      throw new BadRequestException(
        'You cannot change your own account status.',
      );
    return this.db.$transaction(async (tx) => {
      const before = await tx.user.findUnique({
        where: { id },
        select: { id: true, accountStatus: true, isAdmin: true },
      });
      if (!before) throw new NotFoundException('User not found.');
      if (before.isAdmin)
        throw new ForbiddenException(
          'Administrator accounts cannot be changed here.',
        );
      if (
        before.accountStatus !== AccountStatus.ACTIVE &&
        before.accountStatus !== AccountStatus.SUSPENDED
      )
        throw new ConflictException(
          'Closing and closed accounts cannot be changed here.',
        );
      if (before.accountStatus === dto.accountStatus)
        throw new ConflictException('Account already has this status.');
      const changed = await tx.user.updateMany({
        where: { id, accountStatus: before.accountStatus, isAdmin: false },
        data: { accountStatus: dto.accountStatus },
      });
      if (!changed.count)
        throw new ConflictException(
          'Account changed while you were reviewing it. Refresh and try again.',
        );
      const updated = await tx.user.findUniqueOrThrow({
        where: { id },
        select: {
          id: true,
          email: true,
          displayName: true,
          accountStatus: true,
        },
      });
      await this.audit(tx, {
        actorUserId: userId,
        action:
          dto.accountStatus === AccountStatus.SUSPENDED
            ? 'USER_SUSPENDED'
            : 'USER_REACTIVATED',
        entityType: 'User',
        entityId: id,
        reason: dto.reason,
        before: { accountStatus: before.accountStatus },
        after: { accountStatus: dto.accountStatus },
      });
      return updated;
    });
  }

  async companies(
    userId: string,
    query: AdminCompanyStatusDto,
  ): Promise<Page<unknown>> {
    await this.assertAdmin(userId);
    if (query.type && !['CLIENT_PROFILE', 'ORGANIZATION'].includes(query.type))
      throw new BadRequestException('Invalid company type.');
    if (
      query.status &&
      query.status !== 'ALL' &&
      !Object.values(CompanyVerificationStatus).includes(
        query.status as CompanyVerificationStatus,
      )
    )
      throw new BadRequestException('Invalid company verification status.');
    const entityType =
      query.type === 'ORGANIZATION' ? 'ORGANIZATION' : 'CLIENT_PROFILE';
    const status =
      query.verificationStatus ??
      (query.status &&
      Object.values(CompanyVerificationStatus).includes(
        query.status as CompanyVerificationStatus,
      )
        ? (query.status as CompanyVerificationStatus)
        : undefined);
    const q = query.q?.trim();
    if (entityType === 'ORGANIZATION') {
      const where: Prisma.OrganizationWhereInput = {
        ...(status ? { verificationStatus: status } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { legalName: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...this.createdAtFilter(query),
      };
      const [rows, total] = await this.db.$transaction([
        this.db.organization.findMany({
          where,
          include: {
            memberships: {
              where: { status: 'ACTIVE' },
              take: 1,
              include: {
                user: { select: { id: true, displayName: true, email: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
        this.db.organization.count({ where }),
      ]);
      const items = rows.map((row) => ({
        ...row,
        entityType,
        contact: row.memberships[0]?.user ?? null,
      }));
      return this.page(items, query, total);
    }
    const where: Prisma.ClientProfileWhereInput = {
      ...(status ? { verificationStatus: status } : {}),
      ...(q
        ? {
            OR: [
              { companyName: { contains: q, mode: 'insensitive' } },
              { user: { is: { email: { contains: q, mode: 'insensitive' } } } },
            ],
          }
        : {}),
      ...this.createdAtFilter(query),
    };
    const [rows, total] = await this.db.$transaction([
      this.db.clientProfile.findMany({
        where,
        include: {
          user: { select: { id: true, email: true, displayName: true } },
          organization: {
            select: { id: true, name: true, verificationStatus: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.clientProfile.count({ where }),
    ]);
    return this.page(
      rows.map((row) => ({ ...row, entityType })),
      query,
      total,
    );
  }

  async company(
    userId: string,
    id: string,
    entityType: 'CLIENT_PROFILE' | 'ORGANIZATION',
  ) {
    await this.assertAdmin(userId);
    if (entityType !== 'CLIENT_PROFILE' && entityType !== 'ORGANIZATION')
      throw new BadRequestException('Invalid company type.');
    if (entityType === 'ORGANIZATION') {
      const organization = await this.db.organization.findUnique({
        where: { id },
        include: {
          memberships: {
            where: { status: 'ACTIVE' },
            take: 10,
            include: {
              user: { select: { id: true, displayName: true, email: true } },
            },
          },
          jobs: {
            take: 5,
            orderBy: { createdAt: 'desc' },
            select: { id: true, title: true, status: true, createdAt: true },
          },
        },
      });
      if (!organization) throw new NotFoundException('Organization not found.');
      return { ...organization, entityType };
    }
    const profile = await this.db.clientProfile.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
            accountStatus: true,
            createdAt: true,
          },
        },
        organization: {
          select: { id: true, name: true, verificationStatus: true },
        },
        jobs: {
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: { id: true, title: true, status: true, createdAt: true },
        },
      },
    });
    if (!profile) throw new NotFoundException('Company profile not found.');
    return { ...profile, entityType };
  }

  async verifyCompany(userId: string, id: string, dto: VerifyCompanyDto) {
    await this.assertAdmin(userId);
    const next = dto.verified
      ? CompanyVerificationStatus.VERIFIED
      : CompanyVerificationStatus.REJECTED;
    return this.db.$transaction(async (tx) => {
      if (dto.entityType === 'ORGANIZATION') {
        const before = await tx.organization.findUnique({
          where: { id },
          select: { id: true, verificationStatus: true },
        });
        if (!before) throw new NotFoundException('Organization not found.');
        const changed = await tx.organization.updateMany({
          where: { id, verificationStatus: before.verificationStatus },
          data: { verificationStatus: next },
        });
        if (!changed.count)
          throw new ConflictException(
            'Organization changed while you were reviewing it. Refresh and try again.',
          );
        const updated = await tx.organization.findUniqueOrThrow({
          where: { id },
        });
        await this.audit(tx, {
          actorUserId: userId,
          action: dto.verified
            ? 'ORGANIZATION_VERIFIED'
            : 'ORGANIZATION_REJECTED',
          entityType: 'Organization',
          entityId: id,
          reason: dto.reason,
          before: { verificationStatus: before.verificationStatus },
          after: { verificationStatus: next },
        });
        return updated;
      }
      const before = await tx.clientProfile.findUnique({
        where: { id },
        select: { id: true, verificationStatus: true },
      });
      if (!before) throw new NotFoundException('Company profile not found.');
      const changed = await tx.clientProfile.updateMany({
        where: { id, verificationStatus: before.verificationStatus },
        data: { verificationStatus: next },
      });
      if (!changed.count)
        throw new ConflictException(
          'Company profile changed while you were reviewing it. Refresh and try again.',
        );
      const updated = await tx.clientProfile.findUniqueOrThrow({
        where: { id },
      });
      await this.audit(tx, {
        actorUserId: userId,
        action: dto.verified ? 'COMPANY_VERIFIED' : 'COMPANY_REJECTED',
        entityType: 'ClientProfile',
        entityId: id,
        reason: dto.reason,
        before: { verificationStatus: before.verificationStatus },
        after: { verificationStatus: next },
      });
      return updated;
    });
  }

  async reports(
    userId: string,
    query: AdminListQueryDto,
  ): Promise<Page<unknown>> {
    await this.assertAdmin(userId);
    const status =
      query.status === 'ALL'
        ? undefined
        : this.enumFilter(query.status, Object.values(ReportStatus));
    const targetType = this.enumFilter(
      query.type,
      Object.values(ReportTargetType),
    );
    const q = query.q?.trim();
    const where: Prisma.ReportWhereInput = {
      ...(status ? { status: status as ReportStatus } : {}),
      ...(targetType ? { targetType: targetType as ReportTargetType } : {}),
      ...(q
        ? {
            OR: [
              { reason: { contains: q, mode: 'insensitive' } },
              { details: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...this.createdAtFilter(query),
    };
    const [rows, total] = await this.db.$transaction([
      this.db.report.findMany({
        where,
        include: {
          reporter: { select: { id: true, displayName: true, email: true } },
        },
        orderBy: { createdAt: 'asc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.report.count({ where }),
    ]);
    return this.page(await this.attachReportTargets(rows), query, total);
  }

  async report(userId: string, id: string) {
    await this.assertAdmin(userId);
    const row = await this.db.report.findUnique({
      where: { id },
      include: {
        reporter: { select: { id: true, displayName: true, email: true } },
        handledBy: { select: { id: true, displayName: true } },
      },
    });
    if (!row) throw new NotFoundException('Report not found.');
    return (await this.attachReportTargets([row]))[0];
  }

  async updateReport(userId: string, id: string, dto: UpdateAdminReportDto) {
    await this.assertAdmin(userId);
    return this.db.$transaction(async (tx) => {
      const before = await tx.report.findUnique({
        where: { id },
        select: { id: true, status: true, adminNote: true },
      });
      if (!before) throw new NotFoundException('Report not found.');
      if (before.status !== ReportStatus.PENDING)
        throw new ConflictException('This report has already been processed.');
      const changed = await tx.report.updateMany({
        where: { id, status: ReportStatus.PENDING },
        data: {
          status: dto.status,
          adminNote: dto.adminNote.trim(),
          handledById: userId,
        },
      });
      if (!changed.count)
        throw new ConflictException(
          'Report changed while you were reviewing it. Refresh and try again.',
        );
      const updated = await tx.report.findUniqueOrThrow({ where: { id } });
      await this.audit(tx, {
        actorUserId: userId,
        action: `REPORT_${dto.status}`,
        entityType: 'Report',
        entityId: id,
        reason: dto.reason,
        before: { status: before.status },
        after: { status: dto.status, adminNote: dto.adminNote.trim() },
      });
      return updated;
    });
  }

  async payments(
    userId: string,
    query: AdminListQueryDto,
  ): Promise<Page<unknown>> {
    await this.assertAdmin(userId);
    const status = this.enumFilter(query.status, [
      'PENDING',
      'SUCCEEDED',
      'FAILED',
      'REFUNDED',
    ]);
    const q = query.q?.trim();
    const where: Prisma.PaymentWhereInput = {
      ...(status ? { status: status as PaymentStatus } : {}),
      ...(q
        ? {
            user: {
              is: {
                OR: [
                  { email: { contains: q, mode: 'insensitive' } },
                  { displayName: { contains: q, mode: 'insensitive' } },
                ],
              },
            },
          }
        : {}),
      ...this.createdAtFilter(query),
    };
    const [items, total] = await this.db.$transaction([
      this.db.payment.findMany({
        where,
        select: {
          id: true,
          userId: true,
          amount: true,
          currency: true,
          status: true,
          milestoneId: true,
          createdAt: true,
          updatedAt: true,
          user: { select: { email: true, displayName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.payment.count({ where }),
    ]);
    return this.page(items, query, total);
  }

  async ledger(
    userId: string,
    query: AdminListQueryDto,
  ): Promise<Page<unknown>> {
    await this.assertAdmin(userId);
    const status = this.enumFilter(query.status, Object.values(LedgerStatus));
    const q = query.q?.trim();
    const where: Prisma.LedgerTransactionWhereInput = {
      ...(status ? { status: status as LedgerStatus } : {}),
      ...(q
        ? {
            wallet: {
              is: {
                user: {
                  is: {
                    OR: [
                      { email: { contains: q, mode: 'insensitive' } },
                      { displayName: { contains: q, mode: 'insensitive' } },
                    ],
                  },
                },
              },
            },
          }
        : {}),
      ...this.createdAtFilter(query),
    };
    const [items, total] = await this.db.$transaction([
      this.db.ledgerTransaction.findMany({
        where,
        select: {
          id: true,
          walletId: true,
          type: true,
          status: true,
          amount: true,
          currency: true,
          description: true,
          referenceType: true,
          referenceId: true,
          createdAt: true,
          wallet: {
            select: { user: { select: { email: true, displayName: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.ledgerTransaction.count({ where }),
    ]);
    return this.page(items, query, total);
  }

  async auditLogs(
    userId: string,
    query: AdminListQueryDto,
  ): Promise<Page<unknown>> {
    await this.assertAdmin(userId);
    const q = query.q?.trim();
    const where: Prisma.AuditLogWhereInput = {
      ...(query.type
        ? {
            entityType: {
              contains: query.type.trim().slice(0, 50),
              mode: 'insensitive',
            },
          }
        : {}),
      ...(q
        ? {
            OR: [
              { action: { contains: q, mode: 'insensitive' } },
              { entityType: { contains: q, mode: 'insensitive' } },
              { entityId: { contains: q, mode: 'insensitive' } },
              {
                actor: {
                  is: { displayName: { contains: q, mode: 'insensitive' } },
                },
              },
            ],
          }
        : {}),
      ...this.createdAtFilter(query),
    };
    const [items, total] = await this.db.$transaction([
      this.db.auditLog.findMany({
        where,
        select: {
          id: true,
          action: true,
          entityType: true,
          entityId: true,
          metadata: true,
          createdAt: true,
          actor: { select: { id: true, displayName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.auditLog.count({ where }),
    ]);
    return this.page(items, query, total);
  }

  async accountClosures(
    userId: string,
    query: AdminListQueryDto,
  ): Promise<Page<unknown>> {
    await this.assertAdmin(userId);
    const status = this.enumFilter(
      query.status,
      Object.values(AccountClosureStatus),
    );
    const where: Prisma.AccountClosureRequestWhereInput = {
      ...(status ? { status: status as AccountClosureStatus } : {}),
      ...this.createdAtFilter(query, 'requestedAt'),
    };
    const [items, total] = await this.db.$transaction([
      this.db.accountClosureRequest.findMany({
        where,
        select: {
          id: true,
          status: true,
          attempts: true,
          nextAttemptAt: true,
          lastError: true,
          requestedAt: true,
          completedAt: true,
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              accountStatus: true,
            },
          },
        },
        orderBy: { requestedAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.accountClosureRequest.count({ where }),
    ]);
    return this.page(
      items.map((item) => ({
        ...item,
        lastError: this.sanitizeOperationalError(item.lastError),
      })),
      query,
      total,
    );
  }

  private async attachReportTargets<
    T extends { targetType: ReportTargetType; targetId: string },
  >(rows: T[]) {
    const jobIds = rows
      .filter((row) => row.targetType === ReportTargetType.JOB)
      .map((row) => row.targetId);
    const userIds = rows
      .filter((row) => row.targetType === ReportTargetType.USER)
      .map((row) => row.targetId);
    const [jobs, users] = await Promise.all([
      jobIds.length
        ? this.db.job.findMany({
            where: { id: { in: jobIds } },
            select: { id: true, title: true, status: true },
          })
        : Promise.resolve([]),
      userIds.length
        ? this.db.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, displayName: true, accountStatus: true },
          })
        : Promise.resolve([]),
    ]);
    const jobMap = new Map(jobs.map((job) => [job.id, job]));
    const userMap = new Map(users.map((user) => [user.id, user]));
    return rows.map((row) => ({
      ...row,
      target:
        row.targetType === ReportTargetType.JOB
          ? (jobMap.get(row.targetId) ?? null)
          : (userMap.get(row.targetId) ?? null),
    }));
  }

}
