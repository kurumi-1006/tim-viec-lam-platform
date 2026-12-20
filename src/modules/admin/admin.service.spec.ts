import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { AccountStatus, JobStatus } from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AdminService } from './admin.service';
import { AdminAnalyticsService } from './admin-analytics.service';

describe('AdminService access and audited mutations', () => {
  const adminId = 'admin-user';

  function makeService() {
    const db = {
      user: { findFirst: jest.fn() },
      $transaction: jest.fn(),
    };
    const catalog = {};
    const analytics = new AdminAnalyticsService(db as unknown as PrismaService);
    return {
      db,
      analytics,
      service: new AdminService(
        db as unknown as PrismaService,
        catalog as never,
        analytics as never,
      ),
    };
  }

  it('rejects a non-admin before reading admin data', async () => {
    const { db, service } = makeService();
    db.user.findFirst.mockResolvedValue(null);

    await expect(service.overview('member-user', {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(db.user.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'member-user',
        isAdmin: true,
        accountStatus: AccountStatus.ACTIVE,
      },
      select: { id: true },
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('prevents an administrator from suspending their own account', async () => {
    const { db, service } = makeService();
    db.user.findFirst.mockResolvedValue({ id: adminId });

    await expect(
      service.updateUserStatus(adminId, adminId, {
        accountStatus: AccountStatus.SUSPENDED,
        reason: 'Routine review',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('writes the status event and audit log in the same job moderation transaction', async () => {
    const { db, service } = makeService();
    db.user.findFirst.mockResolvedValue({ id: adminId });
    const tx = {
      job: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'job-1',
          status: JobStatus.DRAFT,
          publishedAt: null,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          id: 'job-1',
          status: JobStatus.OPEN,
        }),
      },
      jobStatusEvent: {
        create: jest.fn().mockResolvedValue({ id: 'event-1' }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    };
    db.$transaction.mockImplementation(
      (callback: (client: typeof tx) => unknown) =>
        Promise.resolve(callback(tx)),
    );

    await service.moderateJob(adminId, 'job-1', {
      status: JobStatus.OPEN,
      reason: 'Reviewed the job details',
    });

    expect(tx.jobStatusEvent.create).toHaveBeenCalledTimes(1);
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
    const eventInput = tx.jobStatusEvent.create.mock.calls[0] as unknown as [
      { data: Record<string, unknown> },
    ];
    const auditInput = tx.auditLog.create.mock.calls[0] as unknown as [
      {
        data: {
          action: string;
          entityType: string;
          entityId: string;
          metadata: Record<string, unknown>;
        };
      },
    ];
    expect(eventInput[0].data).toMatchObject({
      jobId: 'job-1',
      actorUserId: adminId,
      fromStatus: JobStatus.DRAFT,
      toStatus: JobStatus.OPEN,
      reason: 'Reviewed the job details',
    });
    expect(auditInput[0].data).toMatchObject({
      actorUserId: adminId,
      action: 'JOB_REOPENED',
      entityType: 'Job',
      entityId: 'job-1',
      metadata: {
        reason: 'Reviewed the job details',
        before: { status: JobStatus.DRAFT },
        after: { status: JobStatus.OPEN },
      },
    });
  });

  it('does not audit a moderation attempt when the job changed concurrently', async () => {
    const { db, service } = makeService();
    db.user.findFirst.mockResolvedValue({ id: adminId });
    const tx = {
      job: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'job-1',
          status: JobStatus.DRAFT,
          publishedAt: null,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findUniqueOrThrow: jest.fn(),
      },
      jobStatusEvent: { create: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    db.$transaction.mockImplementation(
      (callback: (client: typeof tx) => unknown) =>
        Promise.resolve(callback(tx)),
    );

    await expect(
      service.moderateJob(adminId, 'job-1', {
        status: JobStatus.OPEN,
        reason: 'Reviewed the job details',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.jobStatusEvent.create).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });

  it('prevents reopening a cancelled job with a prior contract', async () => {
    const { db, service } = makeService();
    db.user.findFirst.mockResolvedValue({ id: adminId });
    const tx = {
      job: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'job-1',
          status: JobStatus.CANCELLED,
          publishedAt: new Date('2026-12-01T00:00:00.000Z'),
        }),
        updateMany: jest.fn(),
      },
      contract: { count: jest.fn().mockResolvedValue(1) },
      jobStatusEvent: { create: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    db.$transaction.mockImplementation(
      (callback: (client: typeof tx) => unknown) =>
        Promise.resolve(callback(tx)),
    );

    await expect(
      service.moderateJob(adminId, 'job-1', {
        status: JobStatus.OPEN,
        reason: 'Review completed',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.contract.count).toHaveBeenCalledWith({
      where: { jobId: 'job-1' },
    });
    expect(tx.job.updateMany).not.toHaveBeenCalled();
    expect(tx.jobStatusEvent.create).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });
});
