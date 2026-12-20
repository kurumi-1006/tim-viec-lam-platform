import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ApplicationStatus } from '@prisma/client';
import { HiringService } from './hiring.service';

describe('HiringService concurrent state changes', () => {
  const applicationId = 'application-1';
  const employerUserId = 'employer-1';
  const applicantUserId = 'applicant-1';

  function makeService(
    status: ApplicationStatus = ApplicationStatus.SUBMITTED,
    applicationEmployerId = employerUserId,
  ) {
    const application = {
      id: applicationId,
      applicantUserId,
      status,
      job: { client: { userId: applicationEmployerId } },
    };
    const tx = {
      hiringApplication: {
        findFirst: jest.fn().mockResolvedValue(application),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          ...application,
          status: ApplicationStatus.HIRED,
        }),
      },
      applicationEvent: { create: jest.fn().mockResolvedValue({}) },
      interview: {
        create: jest.fn().mockResolvedValue({ id: 'interview-1' }),
      },
    };
    const db = {
      hiringApplication: {
        findUnique: jest.fn().mockResolvedValue(application),
      },
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
        Promise.resolve(callback(tx)),
      ),
    };
    return {
      db,
      tx,
      service: new HiringService(db as never),
    };
  }

  it('uses the previously read status as a compare-and-swap guard', async () => {
    const { tx, service } = makeService();

    await service.updateStatus(
      employerUserId,
      applicationId,
      ApplicationStatus.HIRED,
    );

    expect(tx.hiringApplication.updateMany).toHaveBeenCalledWith({
      where: { id: applicationId, status: ApplicationStatus.SUBMITTED },
      data: { status: ApplicationStatus.HIRED },
    });
    expect(tx.applicationEvent.create).toHaveBeenCalledWith({
      data: {
        applicationId,
        actorUserId: employerUserId,
        fromStatus: ApplicationStatus.SUBMITTED,
        toStatus: ApplicationStatus.HIRED,
      },
    });
  });

  it('treats a repeated status request as an idempotent no-op without a duplicate event', async () => {
    const { tx, service } = makeService(ApplicationStatus.REVIEWING);

    await service.updateStatus(
      employerUserId,
      applicationId,
      ApplicationStatus.REVIEWING,
    );

    expect(tx.hiringApplication.findFirst).toHaveBeenCalledWith({
      where: { id: applicationId, status: ApplicationStatus.REVIEWING },
    });
    expect(tx.hiringApplication.updateMany).not.toHaveBeenCalled();
    expect(tx.applicationEvent.create).not.toHaveBeenCalled();
  });

  it('rejects the repeated status no-op if a concurrent request changed the state', async () => {
    const { tx, service } = makeService(ApplicationStatus.REVIEWING);
    tx.hiringApplication.findFirst.mockResolvedValue(null);

    await expect(
      service.updateStatus(
        employerUserId,
        applicationId,
        ApplicationStatus.REVIEWING,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.hiringApplication.updateMany).not.toHaveBeenCalled();
    expect(tx.applicationEvent.create).not.toHaveBeenCalled();
  });

  it('rejects an employer status update when another request already changed the application', async () => {
    const { tx, service } = makeService();
    tx.hiringApplication.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.updateStatus(
        employerUserId,
        applicationId,
        ApplicationStatus.HIRED,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.hiringApplication.findUniqueOrThrow).not.toHaveBeenCalled();
  });

  it('does not let an applicant withdrawal overwrite a concurrent employer decision', async () => {
    const { tx, service } = makeService();
    tx.hiringApplication.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.updateStatus(
        applicantUserId,
        applicationId,
        ApplicationStatus.WITHDRAWN,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.hiringApplication.updateMany).toHaveBeenCalledWith({
      where: { id: applicationId, status: ApplicationStatus.SUBMITTED },
      data: { status: ApplicationStatus.WITHDRAWN },
    });
  });

  it('does not let a different employer update another employer application', async () => {
    const { db, service } = makeService(
      ApplicationStatus.SUBMITTED,
      'other-employer',
    );

    await expect(
      service.updateStatus(
        employerUserId,
        applicationId,
        ApplicationStatus.REVIEWING,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('does not let an applicant set an employer-controlled status', async () => {
    const { db, service } = makeService();

    await expect(
      service.updateStatus(
        applicantUserId,
        applicationId,
        ApplicationStatus.REVIEWING,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    ApplicationStatus.HIRED,
    ApplicationStatus.REJECTED,
    ApplicationStatus.WITHDRAWN,
  ])('prevents applicant withdrawal from terminal state %s', async (status) => {
    const { db, service } = makeService(status);

    await expect(
      service.updateStatus(
        applicantUserId,
        applicationId,
        ApplicationStatus.WITHDRAWN,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('rejects an employer attempt to use the applicant-only withdrawal state', async () => {
    const { db, service } = makeService();

    await expect(
      service.updateStatus(
        employerUserId,
        applicationId,
        ApplicationStatus.WITHDRAWN,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('rejects an interview scheduled in the past without opening a transaction', async () => {
    const { db, service } = makeService();

    await expect(
      service.scheduleInterview(employerUserId, applicationId, {
        startsAt: new Date(Date.now() - 60_000).toISOString(),
        durationMinutes: 30,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('rolls back an interview when the application changed before scheduling', async () => {
    const { tx, service } = makeService();
    tx.hiringApplication.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.scheduleInterview(employerUserId, applicationId, {
        startsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
        durationMinutes: 30,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.interview.create).not.toHaveBeenCalled();
  });

  it('changes status before creating the interview in the same transaction', async () => {
    const { tx, service } = makeService();
    const operationOrder: string[] = [];
    tx.hiringApplication.updateMany.mockImplementation(() => {
      operationOrder.push('status');
      return Promise.resolve({ count: 1 });
    });
    tx.applicationEvent.create.mockImplementation(() => {
      operationOrder.push('event');
      return Promise.resolve({});
    });
    tx.interview.create.mockImplementation(() => {
      operationOrder.push('interview');
      return Promise.resolve({ id: 'interview-1' });
    });

    await service.scheduleInterview(employerUserId, applicationId, {
      startsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
      durationMinutes: 30,
    });

    expect(operationOrder).toEqual(['status', 'event', 'interview']);
    expect(tx.hiringApplication.updateMany).toHaveBeenCalledWith({
      where: { id: applicationId, status: ApplicationStatus.SUBMITTED },
      data: { status: ApplicationStatus.INTERVIEW },
    });
  });
});

describe('HiringService saved-job state', () => {
  it('returns true when the current user saved the requested job', async () => {
    const findUnique = jest.fn().mockResolvedValue({ jobId: 'job-1' });
    const service = new HiringService({
      savedJob: { findUnique },
    } as never);

    await expect(service.isJobSaved('candidate-1', 'job-1')).resolves.toEqual({
      saved: true,
    });
    expect(findUnique).toHaveBeenCalledWith({
      where: { userId_jobId: { userId: 'candidate-1', jobId: 'job-1' } },
      select: { jobId: true },
    });
  });

  it('returns false when the current user has not saved the job', async () => {
    const findUnique = jest.fn().mockResolvedValue(null);
    const service = new HiringService({
      savedJob: { findUnique },
    } as never);

    await expect(service.isJobSaved('candidate-1', 'job-1')).resolves.toEqual({
      saved: false,
    });
  });
});

describe('HiringService application creation race', () => {
  it('rejects cover letters shorter than 10 non-space characters before reading the job', async () => {
    const jobFindFirst = jest.fn();
    const service = new HiringService({
      job: { findFirst: jobFindFirst },
    } as never);

    await expect(
      service.apply('applicant-1', 'job-1', {
        coverLetter: '         9         ',
        desiredLocation: 'Hà Nội',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(jobFindFirst).not.toHaveBeenCalled();
  });

  it('does not insert an application when the job closes after the initial read', async () => {
    const create = jest.fn();
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([{ status: 'CANCELLED', category: 'EMPLOYMENT' }]),
      hiringApplication: { create },
    };
    const db = {
      job: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'job-1',
          status: 'OPEN',
          category: 'EMPLOYMENT',
          clientProfileId: 'client-profile-1',
        }),
      },
      clientProfile: {
        findUnique: jest.fn().mockResolvedValue({ userId: 'employer-1' }),
      },
      freelancerProfile: {
        findUnique: jest.fn().mockResolvedValue({ id: 'freelancer-profile-1' }),
      },
      $transaction: jest.fn(
        (operation: (client: typeof tx) => Promise<unknown>) => operation(tx),
      ),
    };
    const service = new HiringService(db as never);

    await expect(
      service.apply('applicant-1', 'job-1', {
        coverLetter: 'Interested.',
        desiredLocation: 'Hà Nội',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects an owner applying to their own employment job before opening a transaction', async () => {
    const transaction = jest.fn();
    const db = {
      job: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'job-1',
          status: 'OPEN',
          category: 'EMPLOYMENT',
          clientProfileId: 'client-profile-1',
        }),
      },
      clientProfile: {
        findUnique: jest.fn().mockResolvedValue({ userId: 'employer-1' }),
      },
      freelancerProfile: { findUnique: jest.fn() },
      $transaction: transaction,
    };
    const service = new HiringService(db as never);

    await expect(
      service.apply('employer-1', 'job-1', {
        coverLetter: 'This is a valid introduction.',
        desiredLocation: 'Hà Nội',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(db.freelancerProfile.findUnique).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });
});

describe('HiringService mobile job interaction eligibility', () => {
  const job = {
    id: 'job-1',
    status: 'OPEN',
    category: 'EMPLOYMENT',
    client: { userId: 'employer-1' },
  };

  it('allows a signed-in non-owner who has not applied', async () => {
    const db = {
      job: { findUnique: jest.fn().mockResolvedValue(job) },
      hiringApplication: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const service = new HiringService(db as never);

    await expect(
      service.jobInteractionEligibility('applicant-1', 'job-1'),
    ).resolves.toEqual({
      eligible: true,
      reason: null,
    });
  });

  it('explains when the signed-in user owns the job without querying applications', async () => {
    const db = {
      job: { findUnique: jest.fn().mockResolvedValue(job) },
      hiringApplication: { findFirst: jest.fn() },
    };
    const service = new HiringService(db as never);

    await expect(
      service.jobInteractionEligibility('employer-1', 'job-1'),
    ).resolves.toEqual({
      eligible: false,
      reason: 'OWN_JOB',
    });
    expect(db.hiringApplication.findFirst).not.toHaveBeenCalled();
  });

  it('blocks an owner from interacting with a freelance post as well', async () => {
    const db = {
      job: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ ...job, category: 'FREELANCE' }),
      },
      hiringApplication: { findFirst: jest.fn() },
    };
    const service = new HiringService(db as never);

    await expect(
      service.jobInteractionEligibility('employer-1', 'job-1'),
    ).resolves.toEqual({
      eligible: false,
      reason: 'OWN_JOB',
    });
    expect(db.hiringApplication.findFirst).not.toHaveBeenCalled();
  });

  it('prevents sending a second application from opening the form', async () => {
    const db = {
      job: { findUnique: jest.fn().mockResolvedValue(job) },
      hiringApplication: {
        findFirst: jest.fn().mockResolvedValue({ id: 'application-1' }),
      },
    };
    const service = new HiringService(db as never);

    await expect(
      service.jobInteractionEligibility('applicant-1', 'job-1'),
    ).resolves.toEqual({
      eligible: false,
      reason: 'ALREADY_APPLIED',
    });
  });

  it('rejects jobs that are closed or are not employment posts', async () => {
    const db = {
      job: {
        findUnique: jest.fn().mockResolvedValue({ ...job, status: 'CLOSED' }),
      },
      hiringApplication: { findFirst: jest.fn() },
    };
    const service = new HiringService(db as never);

    await expect(
      service.jobInteractionEligibility('applicant-1', 'job-1'),
    ).resolves.toEqual({
      eligible: false,
      reason: 'JOB_UNAVAILABLE',
    });
    expect(db.hiringApplication.findFirst).not.toHaveBeenCalled();
  });

  it('blocks applying to an employment post whose currency is not VND on mobile', async () => {
    const previousSurface = process.env.API_SURFACE;
    process.env.API_SURFACE = 'mobile';
    const findFirst = jest.fn().mockResolvedValue({
      ...job,
      currency: 'USD',
      clientProfileId: 'client-profile-1',
    });
    const clientProfileFindUnique = jest.fn();
    const service = new HiringService({
      job: { findFirst },
      clientProfile: { findUnique: clientProfileFindUnique },
    } as never);

    try {
      await expect(
        service.apply('applicant-1', 'job-1', {
          coverLetter: 'This is a valid application introduction.',
          desiredLocation: 'Hà Nội',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(findFirst).toHaveBeenCalledWith({
        where: {
          id: 'job-1',
          status: 'OPEN',
          category: 'EMPLOYMENT',
          currency: 'VND',
        },
      });
      expect(clientProfileFindUnique).not.toHaveBeenCalled();
    } finally {
      if (previousSurface === undefined) delete process.env.API_SURFACE;
      else process.env.API_SURFACE = previousSurface;
    }
  });
});
