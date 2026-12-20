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
import { AdminServiceBase } from './admin.service-base';

@Injectable()
export class AdminAnalyticsService extends AdminServiceBase {
  constructor(db: PrismaService) { super(db); }

  async overview(userId: string, range: AdminDateRangeDto) {
    await this.assertAdmin(userId);
    const to = range.to ? new Date(range.to) : new Date();
    const from = range.from
      ? new Date(range.from)
      : new Date(to.getTime() - 13 * 24 * 60 * 60 * 1000);
    if (from > to) throw new BadRequestException('Invalid date range.');
    if (to.getTime() - from.getTime() > 366 * 24 * 60 * 60 * 1000)
      throw new BadRequestException(
        'The overview date range cannot exceed 366 days.',
      );

    const [
      users,
      activeUsers,
      openJobs,
      draftJobs,
      pausedJobs,
      applications,
      activeContracts,
      pendingReports,
      pendingClientVerifications,
      pendingOrganizationVerifications,
      closureQueue,
      activity,
      trendRows,
    ] = await this.db.$transaction([
      this.db.user.count(),
      this.db.user.count({ where: { accountStatus: AccountStatus.ACTIVE } }),
      this.db.job.count({ where: { status: JobStatus.OPEN } }),
      this.db.job.count({ where: { status: JobStatus.DRAFT } }),
      this.db.job.count({ where: { status: JobStatus.PAUSED } }),
      this.db.hiringApplication.count(),
      this.db.contract.count({ where: { status: 'ACTIVE' } }),
      this.db.report.count({ where: { status: ReportStatus.PENDING } }),
      this.db.clientProfile.count({
        where: { verificationStatus: CompanyVerificationStatus.PENDING },
      }),
      this.db.organization.count({
        where: { verificationStatus: CompanyVerificationStatus.PENDING },
      }),
      this.db.accountClosureRequest.count({
        where: {
          status: {
            in: [AccountClosureStatus.PENDING, AccountClosureStatus.FAILED],
          },
        },
      }),
      this.db.auditLog.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          action: true,
          entityType: true,
          entityId: true,
          metadata: true,
          createdAt: true,
          actor: { select: { id: true, displayName: true } },
        },
      }),
      this.db.$queryRaw<Array<{ day: Date; metric: string; count: number }>>`
        SELECT date_trunc('day', events."createdAt")::date AS day,
               events.metric,
               count(*)::int AS count
        FROM (
          SELECT "createdAt", 'users'::text AS metric FROM "User"
          WHERE "createdAt" >= ${from} AND "createdAt" <= ${to}
          UNION ALL
          SELECT "createdAt", 'jobs'::text AS metric FROM "Job"
          WHERE "createdAt" >= ${from} AND "createdAt" <= ${to}
          UNION ALL
          SELECT "createdAt", 'applications'::text AS metric FROM "HiringApplication"
          WHERE "createdAt" >= ${from} AND "createdAt" <= ${to}
        ) events
        GROUP BY 1, 2 ORDER BY 1, 2
      `,
    ]);

    const trends = new Map<
      string,
      { users: number; jobs: number; applications: number }
    >();
    for (const row of trendRows) {
      const day = new Date(row.day).toISOString().slice(0, 10);
      const values = trends.get(day) ?? { users: 0, jobs: 0, applications: 0 };
      if (row.metric === 'users') values.users = row.count;
      if (row.metric === 'jobs') values.jobs = row.count;
      if (row.metric === 'applications') values.applications = row.count;
      trends.set(day, values);
    }

    return {
      from,
      to,
      totals: {
        users,
        activeUsers,
        openJobs,
        draftJobs,
        pausedJobs,
        applications,
        activeContracts,
      },
      queues: {
        pendingReports,
        pendingClientVerifications,
        pendingOrganizationVerifications,
        accountClosures: closureQueue,
      },
      trends: [...trends.entries()].map(([date, values]) => ({
        date,
        ...values,
      })),
      recentActivity: activity,
    };
  }
}
