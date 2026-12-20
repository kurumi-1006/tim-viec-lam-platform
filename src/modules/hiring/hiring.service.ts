import { isMobileApiSurface } from '../../common/api-surface-context';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApplicationStatus,
  JobCategory,
  JobStatus,
  ReportTargetType,
} from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type {
  ApplyForJobDto,
  CreateReportDto,
  ScheduleInterviewDto,
} from './hiring.dto';

const EMPLOYER_STATUSES = new Set<ApplicationStatus>([
  ApplicationStatus.REVIEWING,
  ApplicationStatus.SHORTLISTED,
  ApplicationStatus.INTERVIEW,
  ApplicationStatus.OFFERED,
  ApplicationStatus.HIRED,
  ApplicationStatus.REJECTED,
]);

@Injectable()
export class HiringService {
  constructor(private readonly db: PrismaService) {}

  async jobInteractionEligibility(userId: string, jobId: string) {
    const job = await this.db.job.findUnique({
      where: { id: jobId },
      select: {
        id: true,
        status: true,
        category: true,
        currency: true,
        client: { select: { userId: true } },
      },
    });
    if (!job || job.status !== JobStatus.OPEN) {
      return { eligible: false, reason: 'JOB_UNAVAILABLE' as const };
    }
    if (job.client.userId === userId) {
      return { eligible: false, reason: 'OWN_JOB' as const };
    }
    if (
      job.category !== JobCategory.EMPLOYMENT ||
      (isMobileApi() && job.currency.toUpperCase() !== 'VND')
    ) {
      return { eligible: false, reason: 'JOB_UNAVAILABLE' as const };
    }
    const existing = await this.db.hiringApplication.findFirst({
      where: { jobId, applicantUserId: userId },
      select: { id: true },
    });
    if (existing) {
      return { eligible: false, reason: 'ALREADY_APPLIED' as const };
    }
    return { eligible: true, reason: null };
  }

  async apply(userId: string, jobId: string, dto: ApplyForJobDto) {
    const coverLetter =
      typeof dto.coverLetter === 'string' ? dto.coverLetter.trim() : '';
    if (coverLetter.length < 10)
      throw new BadRequestException(
        'The cover letter must contain at least 10 non-space characters.',
      );
    const desiredLocation =
      typeof dto.desiredLocation === 'string' ? dto.desiredLocation.trim() : '';
    if (desiredLocation.length < 2 || desiredLocation.length > 160)
      throw new BadRequestException(
        'The desired work location must contain 2 to 160 characters.',
      );
    const job = await this.db.job.findFirst({
      where: {
        id: jobId,
        status: JobStatus.OPEN,
        category: JobCategory.EMPLOYMENT,
        ...(isMobileApi() ? { currency: 'VND' } : {}),
      },
    });
    if (!job) throw new NotFoundException('Employment opportunity not found.');
    if (isMobileApi() && job.currency.toUpperCase() !== 'VND')
      throw new NotFoundException('Employment opportunity not found.');
    if (
      (
        await this.db.clientProfile.findUnique({
          where: { id: job.clientProfileId },
          select: { userId: true },
        })
      )?.userId === userId
    ) {
      throw new BadRequestException('You cannot apply to your own job.');
    }
    if (dto.resumeId) {
      const owned = await this.db.resume.findFirst({
        where: { id: dto.resumeId, profile: { userId } },
        select: { id: true },
      });
      if (!owned)
        throw new ForbiddenException('The selected resume is not yours.');
    }
    const applicantProfile = await this.db.freelancerProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    try {
      return await this.db.$transaction(async (tx) => {
        const [lockedJob] = await tx.$queryRaw<
          Array<{ status: JobStatus; category: JobCategory; currency: string }>
        >`
          SELECT "status", "category", "currency"
          FROM "Job"
          WHERE "id" = ${jobId}::uuid
          FOR UPDATE
        `;
        if (
          !lockedJob ||
          lockedJob.status !== JobStatus.OPEN ||
          lockedJob.category !== JobCategory.EMPLOYMENT ||
          (isMobileApi() && lockedJob.currency.toUpperCase() !== 'VND')
        )
          throw new ConflictException(
            'This employment opportunity closed before your application was saved.',
          );
        const application = await tx.hiringApplication.create({
          data: {
            jobId,
            applicantUserId: userId,
            applicantProfileId: applicantProfile?.id,
            resumeId: dto.resumeId,
            desiredLocation,
            coverLetter,
          },
          include: {
            job: { include: { client: true } },
            resume: { select: { id: true, fileName: true } },
          },
        });
        await tx.applicationEvent.create({
          data: {
            applicationId: application.id,
            actorUserId: userId,
            fromStatus: null,
            toStatus: ApplicationStatus.SUBMITTED,
          },
        });
        return application;
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002')
        throw new ConflictException('You have already applied for this job.');
      throw error;
    }
  }

  async mine(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const where = {
      applicantUserId: userId,
      ...(isMobileApi()
        ? { job: { category: JobCategory.EMPLOYMENT, currency: 'VND' } }
        : {}),
    };
    const [items, total] = await this.db.$transaction([
      this.db.hiringApplication.findMany({
        where,
        include: {
          job: {
            include: {
              client: { select: { companyName: true } },
              skills: { include: { skill: true } },
            },
          },
          resume: { select: { id: true, fileName: true } },
          interviews: { orderBy: { startsAt: 'asc' } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.db.hiringApplication.count({ where }),
    ]);
    return { items, page, limit, total, pages: Math.ceil(total / limit) };
  }

  async forJob(
    userId: string,
    jobId: string,
    page = 1,
    limit = 20,
    employmentOnly = false,
  ) {
    const job = await this.db.job.findFirst({
      where: {
        id: jobId,
        client: { userId },
        ...(employmentOnly
          ? { category: JobCategory.EMPLOYMENT, currency: 'VND' }
          : {}),
      },
      select: { id: true },
    });
    if (!job) throw new NotFoundException();
    const where = { jobId };
    const [items, total] = await this.db.$transaction([
      this.db.hiringApplication.findMany({
        where,
        include: {
          applicant: {
            select: {
              id: true,
              displayName: true,
              freelancer: {
                select: {
                  id: true,
                  headline: true,
                  location: true,
                  avatarUrl: true,
                  skills: { select: { skill: { select: { name: true } } } },
                },
              },
            },
          },
          resume: { select: { id: true, fileName: true } },
          interviews: { orderBy: { startsAt: 'asc' } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.hiringApplication.count({ where }),
    ]);
    return { items, page, limit, total, pages: Math.ceil(total / limit) };
  }

  async updateStatus(userId: string, id: string, status: ApplicationStatus) {
    const application = await this.db.hiringApplication.findUnique({
      where: { id },
      include: { job: { include: { client: true } } },
    });
    if (!application) throw new NotFoundException();
    this.assertMobileEmploymentJob(application.job);
    if (
      application.applicantUserId === userId &&
      status === ApplicationStatus.WITHDRAWN
    ) {
      if (
        new Set<ApplicationStatus>([
          ApplicationStatus.HIRED,
          ApplicationStatus.REJECTED,
          ApplicationStatus.WITHDRAWN,
        ]).has(application.status)
      )
        throw new ConflictException(
          'This application can no longer be withdrawn.',
        );
      return this.updateApplicationStatus(
        id,
        application.status,
        status,
        userId,
      );
    }
    if (application.job.client.userId !== userId)
      throw new ForbiddenException();
    if (!EMPLOYER_STATUSES.has(status))
      throw new BadRequestException(
        'Employers cannot set this application status.',
      );
    if (
      new Set<ApplicationStatus>([
        ApplicationStatus.WITHDRAWN,
        ApplicationStatus.REJECTED,
        ApplicationStatus.HIRED,
      ]).has(application.status)
    )
      throw new ConflictException('This application is already closed.');
    return this.updateApplicationStatus(id, application.status, status, userId);
  }

  async scheduleInterview(
    userId: string,
    id: string,
    dto: ScheduleInterviewDto,
  ) {
    const application = await this.db.hiringApplication.findUnique({
      where: { id },
      include: { job: { include: { client: true } } },
    });
    if (!application) throw new NotFoundException();
    this.assertMobileEmploymentJob(application.job);
    if (application.job.client.userId !== userId)
      throw new ForbiddenException();
    if (
      new Set<ApplicationStatus>([
        ApplicationStatus.REJECTED,
        ApplicationStatus.WITHDRAWN,
        ApplicationStatus.HIRED,
      ]).has(application.status)
    )
      throw new ConflictException('This application cannot be scheduled.');
    const startsAt = new Date(dto.startsAt);
    if (startsAt <= new Date())
      throw new BadRequestException('Interview time must be in the future.');
    return this.db.$transaction(async (tx) => {
      const updated = await tx.hiringApplication.updateMany({
        where: { id, status: application.status },
        data: { status: ApplicationStatus.INTERVIEW },
      });
      if (updated.count !== 1)
        throw new ConflictException(
          'This application changed while the interview was being scheduled.',
        );
      await tx.applicationEvent.create({
        data: {
          applicationId: id,
          actorUserId: userId,
          fromStatus: application.status,
          toStatus: ApplicationStatus.INTERVIEW,
        },
      });
      return tx.interview.create({
        data: {
          applicationId: id,
          interviewerUserId: userId,
          startsAt,
          durationMinutes: dto.durationMinutes,
          meetingUrl: dto.meetingUrl,
          notes: dto.notes,
        },
      });
    });
  }

  private async updateApplicationStatus(
    id: string,
    expectedStatus: ApplicationStatus,
    status: ApplicationStatus,
    actorUserId: string,
  ) {
    return this.db.$transaction(async (tx) => {
      if (expectedStatus === status) {
        const unchanged = await tx.hiringApplication.findFirst({
          where: { id, status: expectedStatus },
        });
        if (!unchanged)
          throw new ConflictException(
            'This application changed while the status was being updated.',
          );
        return unchanged;
      }
      const updated = await tx.hiringApplication.updateMany({
        where: { id, status: expectedStatus },
        data: { status },
      });
      if (updated.count !== 1)
        throw new ConflictException(
          'This application changed while the status was being updated.',
        );
      await tx.applicationEvent.create({
        data: {
          applicationId: id,
          actorUserId,
          fromStatus: expectedStatus,
          toStatus: status,
        },
      });
      return tx.hiringApplication.findUniqueOrThrow({ where: { id } });
    });
  }

  private assertMobileEmploymentJob(job: {
    category: JobCategory;
    currency: string;
  }) {
    if (
      isMobileApi() &&
      (job.category !== JobCategory.EMPLOYMENT ||
        job.currency.toUpperCase() !== 'VND')
    )
      throw new NotFoundException();
  }

  async saveJob(userId: string, jobId: string, employmentOnly = false) {
    const job = await this.db.job.findUnique({
      where: { id: jobId },
      select: { category: true, currency: true },
    });
    if (!job) throw new NotFoundException('Job not found.');
    if (
      employmentOnly &&
      (job.category !== JobCategory.EMPLOYMENT ||
        job.currency.toUpperCase() !== 'VND')
    )
      throw new NotFoundException('Employment opportunity not found.');
    return this.db.savedJob.upsert({
      where: { userId_jobId: { userId, jobId } },
      create: { userId, jobId },
      update: {},
      include: {
        job: {
          include: {
            client: { select: { companyName: true } },
            skills: { include: { skill: true } },
          },
        },
      },
    });
  }

  async removeSavedJob(userId: string, jobId: string) {
    await this.db.savedJob.deleteMany({ where: { userId, jobId } });
    return { removed: true };
  }

  async isJobSaved(userId: string, jobId: string) {
    const savedJob = await this.db.savedJob.findUnique({
      where: { userId_jobId: { userId, jobId } },
      select: { jobId: true },
    });
    return { saved: Boolean(savedJob) };
  }

  savedJobs(userId: string, page = 1, limit = 20, employmentOnly = false) {
    return this.db.savedJob.findMany({
      where: {
        userId,
        job: {
          status: JobStatus.OPEN,
          ...(employmentOnly
            ? { category: JobCategory.EMPLOYMENT, currency: 'VND' }
            : {}),
        },
      },
      include: {
        job: {
          include: {
            client: { select: { companyName: true } },
            skills: { include: { skill: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });
  }

  async createReport(userId: string, dto: CreateReportDto) {
    if (dto.targetType === ReportTargetType.JOB) {
      const job = await this.db.job.findUnique({
        where: { id: dto.targetId },
        select: { client: { select: { userId: true } } },
      });
      if (!job) throw new NotFoundException('The reported job was not found.');
      if (job.client.userId === userId)
        throw new BadRequestException('You cannot report your own job.');
    } else {
      if (dto.targetId === userId)
        throw new BadRequestException('You cannot report yourself.');
      const target = await this.db.user.findUnique({
        where: { id: dto.targetId },
        select: { id: true },
      });
      if (!target)
        throw new NotFoundException('The reported user was not found.');
    }
    return this.db.report.create({
      data: {
        reporterUserId: userId,
        targetType: dto.targetType,
        targetId: dto.targetId,
        reason: dto.reason.trim(),
        details: dto.details?.trim() ?? '',
      },
    });
  }
}

function isMobileApi() {
  return isMobileApiSurface();
}
