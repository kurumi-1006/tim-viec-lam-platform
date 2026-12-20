import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infrastructure/database/prisma.service';
import { AuthRepository } from '../src/modules/auth/repositories/auth.repository';
import { NotificationService } from '../src/modules/notifications/services/notifications.service';
import { ObjectStorageService } from '../src/modules/ai/services/object-storage.service';
import { RedisThrottlerStorage } from '../src/infrastructure/security/redis-throttler.storage';
import { ChatGateway } from '../src/modules/chat/gateways/chat.gateway';
import { AccountClosureProcessor } from '../src/modules/auth/services/account-closure.processor';

describe('Tìm Việc Làm API (e2e)', () => {
  let app: INestApplication<App>;
  const transactionClientRef: { current: unknown } = { current: undefined };
  const transaction = jest.fn((operation: unknown): Promise<unknown> => {
    if (Array.isArray(operation)) return Promise.all(operation);
    return (operation as (tx: unknown) => Promise<unknown>)(
      transactionClientRef.current,
    );
  });
  const prismaMock = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    $transaction: transaction,
    $queryRaw: jest.fn(),
    job: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    clientProfile: { findUnique: jest.fn() },
    freelancerProfile: { findUnique: jest.fn() },
    hiringApplication: { create: jest.fn() },
    applicationEvent: { create: jest.fn() },
    contract: { findUnique: jest.fn() },
    review: { create: jest.fn() },
    proposal: { create: jest.fn() },
  };
  transactionClientRef.current = prismaMock;
  const authMock = { findActiveSession: jest.fn().mockResolvedValue(true) };
  const notificationMock = {
    notify: jest.fn().mockResolvedValue({ id: 'notification-id' }),
  };
  const throttlerStorageMock = {
    increment: jest.fn().mockResolvedValue({
      totalHits: 1,
      timeToExpire: 60,
      isBlocked: false,
      timeToBlockExpire: 0,
    }),
  };
  const contractId = '00000000-0000-4000-8000-000000000001';
  const clientId = '00000000-0000-4000-8000-000000000002';
  const freelancerId = '00000000-0000-4000-8000-000000000003';
  const contract = {
    id: contractId,
    status: 'COMPLETED',
    client: { userId: clientId },
    freelancer: { userId: freelancerId },
  };
  let jwt: JwtService;
  let jwtSecret: string;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'test-secret-long-enough-for-jwt-e2e-test';
    process.env.REDIS_URL = '';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .overrideProvider(AuthRepository)
      .useValue(authMock)
      .overrideProvider(NotificationService)
      .useValue(notificationMock)
      .overrideProvider(ObjectStorageService)
      .useValue({ put: jest.fn(), delete: jest.fn() })
      .overrideProvider(RedisThrottlerStorage)
      .useValue(throttlerStorageMock)
      .overrideProvider(ChatGateway)
      .useValue({})
      .overrideProvider(AccountClosureProcessor)
      .useValue({})
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
    jwt = app.get(JwtService);
    jwtSecret = app.get(ConfigService).getOrThrow<string>('JWT_ACCESS_SECRET');
  });

  afterAll(async () => {
    await app?.close();
  });

  it('serves health and paginated public jobs without database credentials', async () => {
    const server = app.getHttpServer();
    await request(server)
      .get('/api/v1/health')
      .expect(200)
      .expect((response) => {
        const body = JSON.parse(response.text) as { data: { status: string } };
        expect(body.data.status).toBe('ok');
      });
    await request(server)
      .get('/api/v1/jobs?page=1&limit=10')
      .expect(200)
      .expect((response) => {
        const body = JSON.parse(response.text) as {
          data: unknown[];
          meta: { page: number; limit: number; total: number; pages: number };
        };
        expect(body.data).toEqual([]);
        expect(body.meta).toEqual({ page: 1, limit: 10, total: 0, pages: 0 });
      });
  });

  it('allows both contract participants to review each other over HTTP', async () => {
    prismaMock.contract.findUnique.mockResolvedValue(contract);
    prismaMock.review.create.mockResolvedValue({ id: 'review-id' });
    const clientToken = await jwt.signAsync(
      {
        sub: clientId,
        email: 'client@example.test',
        mode: 'CLIENT',
        sid: 'session-client',
      },
      { secret: jwtSecret },
    );
    const freelancerToken = await jwt.signAsync(
      {
        sub: freelancerId,
        email: 'freelancer@example.test',
        mode: 'FREELANCER',
        sid: 'session-freelancer',
      },
      { secret: jwtSecret },
    );

    await request(app.getHttpServer())
      .post(`/api/v1/contracts/${contractId}/reviews`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ rating: 5, comment: 'Great work' })
      .expect(201);
    expect(prismaMock.review.create).toHaveBeenLastCalledWith({
      data: {
        contractId,
        reviewerUserId: clientId,
        subjectUserId: freelancerId,
        rating: 5,
        comment: 'Great work',
      },
    });

    await request(app.getHttpServer())
      .post(`/api/v1/contracts/${contractId}/reviews`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ rating: 4 })
      .expect(201);
    expect(prismaMock.review.create).toHaveBeenLastCalledWith({
      data: {
        contractId,
        reviewerUserId: freelancerId,
        subjectUserId: clientId,
        rating: 4,
        comment: '',
      },
    });
  });

  it('rejects reviews from outsiders and reviews before completion', async () => {
    prismaMock.contract.findUnique.mockResolvedValue(contract);
    const token = await jwt.signAsync(
      {
        sub: '00000000-0000-4000-8000-000000000004',
        email: 'outsider@example.test',
        mode: 'CLIENT',
        sid: 'session-outsider',
      },
      { secret: jwtSecret },
    );
    await request(app.getHttpServer())
      .post(`/api/v1/contracts/${contractId}/reviews`)
      .set('Authorization', `Bearer ${token}`)
      .send({ rating: 5 })
      .expect(403);

    prismaMock.contract.findUnique.mockResolvedValue({
      ...contract,
      status: 'ACTIVE',
    });
    const clientToken = await jwt.signAsync(
      {
        sub: clientId,
        email: 'client@example.test',
        mode: 'CLIENT',
        sid: 'session-client',
      },
      { secret: jwtSecret },
    );
    await request(app.getHttpServer())
      .post(`/api/v1/contracts/${contractId}/reviews`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ rating: 5 })
      .expect(400);
  });

  it('rejects review ratings outside the supported 1-to-5 range over HTTP', async () => {
    prismaMock.contract.findUnique.mockResolvedValue(contract);
    prismaMock.review.create.mockClear();
    const clientToken = await jwt.signAsync(
      {
        sub: clientId,
        email: 'client@example.test',
        mode: 'CLIENT',
        sid: 'session-client',
      },
      { secret: jwtSecret },
    );

    for (const rating of [0, 6]) {
      await request(app.getHttpServer())
        .post(`/api/v1/contracts/${contractId}/reviews`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ rating })
        .expect(400);
    }
    expect(prismaMock.review.create).not.toHaveBeenCalled();
  });

  it('rejects malformed resume IDs before reaching the database over HTTP', async () => {
    const applicantToken = await jwt.signAsync(
      {
        sub: freelancerId,
        email: 'freelancer@example.test',
        mode: 'FREELANCER',
        sid: 'session-freelancer',
      },
      { secret: jwtSecret },
    );

    await request(app.getHttpServer())
      .post('/api/v1/jobs/00000000-0000-4000-8000-000000000010/applications')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ resumeId: 'not-a-uuid' })
      .expect(400);
  });

  it('requires a trimmed cover letter and desired location over HTTP', async () => {
    const applicantToken = await jwt.signAsync(
      {
        sub: freelancerId,
        email: 'freelancer@example.test',
        mode: 'FREELANCER',
        sid: 'session-freelancer',
      },
      { secret: jwtSecret },
    );
    prismaMock.job.findFirst.mockClear();
    const applicationUrl = `/api/v1/jobs/${contractId}/applications`;
    for (const payload of [
      {},
      { coverLetter: null },
      { coverLetter: '1234567890' },
      { coverLetter: ' '.repeat(10) },
      { coverLetter: '  123456789  ' },
    ]) {
      await request(app.getHttpServer())
        .post(applicationUrl)
        .set('Authorization', `Bearer ${applicantToken}`)
        .send(payload)
        .expect(400);
    }
    expect(prismaMock.job.findFirst).not.toHaveBeenCalled();

    prismaMock.job.findFirst.mockResolvedValueOnce({
      id: contractId,
      status: 'OPEN',
      category: 'EMPLOYMENT',
      clientProfileId: 'client-profile-id',
    });
    prismaMock.clientProfile.findUnique.mockResolvedValueOnce({
      userId: clientId,
    });
    prismaMock.freelancerProfile.findUnique.mockResolvedValueOnce({
      id: 'freelancer-profile-id',
    });
    prismaMock.$queryRaw.mockResolvedValueOnce([
      { status: 'OPEN', category: 'EMPLOYMENT' },
    ]);
    prismaMock.hiringApplication.create.mockResolvedValueOnce({
      id: 'application-id',
      coverLetter: '1234567890',
    });
    prismaMock.applicationEvent.create.mockResolvedValueOnce({
      id: 'application-event-id',
    });

    await request(app.getHttpServer())
      .post(applicationUrl)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ coverLetter: '  1234567890  ', desiredLocation: '  Hà Nội  ' })
      .expect(201);

    const [createArguments] = prismaMock.hiringApplication.create.mock
      .calls[0] as unknown as [
      { data: { coverLetter: string; desiredLocation: string } },
    ];
    expect(createArguments.data.coverLetter).toBe('1234567890');
    expect(createArguments.data.desiredLocation).toBe('Hà Nội');
    expect(prismaMock.applicationEvent.create).toHaveBeenCalledWith({
      data: {
        applicationId: 'application-id',
        actorUserId: freelancerId,
        fromStatus: null,
        toStatus: 'SUBMITTED',
      },
    });
  });

  it('rejects blank job title and description after normalization over HTTP', async () => {
    const employerToken = await jwt.signAsync(
      {
        sub: clientId,
        email: 'client@example.test',
        mode: 'CLIENT',
        sid: 'session-client',
      },
      { secret: jwtSecret },
    );
    prismaMock.job.create.mockClear();

    await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        title: '     ',
        description: ' '.repeat(30),
        type: 'FIXED',
      })
      .expect(400);

    expect(prismaMock.job.create).not.toHaveBeenCalled();
  });

  it('rejects blank proposal and counter-offer text after normalization over HTTP', async () => {
    const freelancerToken = await jwt.signAsync(
      {
        sub: freelancerId,
        email: 'freelancer@example.test',
        mode: 'FREELANCER',
        sid: 'session-freelancer',
      },
      { secret: jwtSecret },
    );
    const proposalId = '00000000-0000-4000-8000-000000000011';
    prismaMock.proposal.create.mockClear();

    await request(app.getHttpServer())
      .post(`/api/v1/jobs/${contractId}/proposals`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ coverLetter: ' '.repeat(30), bidAmount: 10 })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/v1/proposals/${proposalId}/counter-offers`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ amount: 10, message: ' '.repeat(10) })
      .expect(400);

    expect(prismaMock.proposal.create).not.toHaveBeenCalled();
  });

  it('rejects whitespace-only report reasons after normalization over HTTP', async () => {
    const reporterToken = await jwt.signAsync(
      {
        sub: freelancerId,
        email: 'freelancer@example.test',
        mode: 'FREELANCER',
        sid: 'session-freelancer',
      },
      { secret: jwtSecret },
    );

    for (const reason of ['   ', ' a ']) {
      await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${reporterToken}`)
        .send({
          targetType: 'JOB',
          targetId: '00000000-0000-4000-8000-000000000010',
          reason,
        })
        .expect(400);
    }
  });

  it('rejects blank contract text after normalization before database access', async () => {
    const participantToken = await jwt.signAsync(
      {
        sub: clientId,
        email: 'client@example.test',
        mode: 'CLIENT',
        sid: 'session-client',
      },
      { secret: jwtSecret },
    );
    prismaMock.contract.findUnique.mockClear();

    await request(app.getHttpServer())
      .post(`/api/v1/contracts/${contractId}/milestones`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({ title: '  ', amount: 20 })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/v1/contracts/${contractId}/time-entries`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({
        description: '     ',
        minutes: 30,
        startedAt: '2026-11-18T12:00:00.000Z',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/v1/contracts/${contractId}/cancellation-requests`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({ reason: '          ' })
      .expect(400);

    expect(prismaMock.contract.findUnique).not.toHaveBeenCalled();
  });

  it('rejects whitespace-only chat messages after normalization over HTTP', async () => {
    const participantToken = await jwt.signAsync(
      {
        sub: clientId,
        email: 'client@example.test',
        mode: 'CLIENT',
        sid: 'session-client',
      },
      { secret: jwtSecret },
    );

    await request(app.getHttpServer())
      .post(
        '/api/v1/conversations/00000000-0000-4000-8000-000000000020/messages',
      )
      .set('Authorization', `Bearer ${participantToken}`)
      .send({ body: '    ' })
      .expect(400);
  });

  it('rejects malformed chat idempotency keys over HTTP', async () => {
    const participantToken = await jwt.signAsync(
      {
        sub: clientId,
        email: 'client@example.test',
        mode: 'CLIENT',
        sid: 'session-client',
      },
      { secret: jwtSecret },
    );

    await request(app.getHttpServer())
      .post(
        '/api/v1/conversations/00000000-0000-4000-8000-000000000020/messages',
      )
      .set('Authorization', `Bearer ${participantToken}`)
      .send({ body: 'Message', idempotencyKey: 'not-a-uuid' })
      .expect(400);
  });
});
