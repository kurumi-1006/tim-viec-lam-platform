import { PrismaClient } from '@prisma/client';
import {
  AccountMode,
  AiChatAnswerSource,
  ApplicationStatus,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { ConflictException } from '@nestjs/common';
import { ProposalsRepository } from '../src/modules/proposals/repositories/proposals.repository';
import { MarketplaceRepository } from '../src/modules/marketplace/repositories/marketplace.repository';
import { HiringService } from '../src/modules/hiring/hiring.service';
import { AuthRepository } from '../src/modules/auth/repositories/auth.repository';
import { AiRepository } from '../src/modules/ai/repositories/ai.repository';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) throw new Error('TEST_DATABASE_URL is required.');
const db = new PrismaClient({ datasourceUrl: databaseUrl });
afterAll(async () => db.$disconnect());

const createUser = (email: string) =>
  db.user.create({
    data: {
      email,
      displayName: 'Integration Test',
    },
  });

describe('PostgreSQL integration: AI chat generation lease', () => {
  const repository = new AiRepository(db as never);

  it('allows only one simultaneous generation turn per conversation', async () => {
    const user = await createUser(`ai-chat-lock-${randomUUID()}@example.test`);
    try {
      const conversation = await db.aiChatConversation.create({
        data: { userId: user.id, mode: AccountMode.FREELANCER },
      });
      const outcomes = await Promise.all([
        repository.beginChatTurn(
          user.id,
          conversation.id,
          AccountMode.FREELANCER,
          'First question',
        ),
        repository.beginChatTurn(
          user.id,
          conversation.id,
          AccountMode.FREELANCER,
          'Concurrent question',
        ),
      ]);

      expect(outcomes.map((item) => item.status).sort()).toEqual([
        'busy',
        'ok',
      ]);
      await expect(
        db.aiChatMessage.count({ where: { conversationId: conversation.id } }),
      ).resolves.toBe(1);
      const state = await db.aiChatConversation.findUniqueOrThrow({
        where: { id: conversation.id },
        select: { nextSequence: true, generationLockedUntil: true },
      });
      expect(state.nextSequence).toBe(2);
      expect(state.generationLockedUntil).toBeInstanceOf(Date);
    } finally {
      await db.user.delete({ where: { id: user.id } });
    }
  });

  it('releases the lease without inserting a message when the user window is full', async () => {
    const user = await createUser(`ai-chat-limit-${randomUUID()}@example.test`);
    const windowStart = new Date(
      Math.floor(Date.now() / (10 * 60 * 1000)) * (10 * 60 * 1000),
    );
    try {
      const conversation = await db.aiChatConversation.create({
        data: { userId: user.id, mode: AccountMode.FREELANCER },
      });
      await db.aiChatRateLimit.create({
        data: { userId: user.id, windowStart, count: 20 },
      });

      const result = await repository.beginChatTurn(
        user.id,
        conversation.id,
        AccountMode.FREELANCER,
        'A blocked question',
      );

      expect(result.status).toBe('rate_limited');
      await expect(
        db.aiChatMessage.count({ where: { conversationId: conversation.id } }),
      ).resolves.toBe(0);
      await expect(
        db.aiChatConversation.findUniqueOrThrow({
          where: { id: conversation.id },
          select: { generationLockedUntil: true },
        }),
      ).resolves.toEqual({ generationLockedUntil: null });
    } finally {
      await db.user.delete({ where: { id: user.id } });
    }
  });

  it('fences completion and release from a generation whose lease was reclaimed', async () => {
    const user = await createUser(`ai-chat-fence-${randomUUID()}@example.test`);
    try {
      const conversation = await db.aiChatConversation.create({
        data: { userId: user.id, mode: AccountMode.FREELANCER },
      });
      const first = await repository.beginChatTurn(
        user.id,
        conversation.id,
        AccountMode.FREELANCER,
        'First question',
      );
      if (first.status !== 'ok')
        throw new Error('First turn did not acquire the lease.');

      await db.aiChatConversation.update({
        where: { id: conversation.id },
        data: { generationLockedUntil: new Date(Date.now() - 1_000) },
      });
      const second = await repository.beginChatTurn(
        user.id,
        conversation.id,
        AccountMode.FREELANCER,
        'Second question',
      );
      if (second.status !== 'ok')
        throw new Error('Second turn did not reclaim the lease.');
      expect(second.generationLock).not.toEqual(first.generationLock);

      await expect(
        repository.completeChatTurn(
          conversation.id,
          first.generationLock,
          'Stale answer',
          {
            source: AiChatAnswerSource.SYSTEM,
            suggestions: [],
            relatedJobs: [],
          },
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      await repository.releaseChatTurn(conversation.id, first.generationLock);

      await expect(
        db.aiChatConversation.findUniqueOrThrow({
          where: { id: conversation.id },
          select: { generationLockedUntil: true },
        }),
      ).resolves.toEqual({ generationLockedUntil: second.generationLock });
      await expect(
        db.aiChatMessage.count({
          where: { conversationId: conversation.id, role: 'ASSISTANT' },
        }),
      ).resolves.toBe(0);

      await repository.completeChatTurn(
        conversation.id,
        second.generationLock,
        'Current answer',
        {
          source: AiChatAnswerSource.SYSTEM,
          suggestions: [],
          relatedJobs: [],
        },
      );
      await expect(
        db.aiChatMessage.findMany({
          where: { conversationId: conversation.id, role: 'ASSISTANT' },
          select: { body: true },
        }),
      ).resolves.toEqual([{ body: 'Current answer' }]);
    } finally {
      await db.user.delete({ where: { id: user.id } });
    }
  });
});

describe('PostgreSQL integration: notification outbox', () => {
  it('persists the notification and outbox record together', async () => {
    const email = `outbox-${randomUUID()}@example.test`;
    const user = await createUser(email);
    try {
      const notification = await db.notification.create({
        data: {
          userId: user.id,
          type: 'TEST',
          title: 'Test notification',
          body: 'Persisted with the outbox',
          delivery: {
            create: {
              recipientEmail: email,
              subject: 'Test notification',
              body: 'Persisted with the outbox',
            },
          },
        },
        include: { delivery: true },
      });
      expect(notification.delivery?.status).toBe('PENDING');
      expect(notification.delivery?.notificationId).toBe(notification.id);
    } finally {
      await db.user.delete({ where: { id: user.id } });
    }
  });

  it('rolls back the notification and outbox when the transaction fails', async () => {
    const email = `rollback-${randomUUID()}@example.test`;
    await expect(
      db.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            displayName: 'Rollback Test',
          },
        });
        await tx.notification.create({
          data: {
            userId: user.id,
            type: 'TEST',
            title: 'Will roll back',
            body: 'Transaction failure',
            delivery: {
              create: {
                recipientEmail: email,
                subject: 'Will roll back',
                body: 'Transaction failure',
              },
            },
          },
        });
        throw new Error('intentional rollback');
      }),
    ).rejects.toThrow('intentional rollback');
    await expect(db.user.findUnique({ where: { email } })).resolves.toBeNull();
  });
});

describe('PostgreSQL integration: production hardening migration', () => {
  it('persists account-closure tasks and installs trigram search indexes', async () => {
    const user = await createUser(`closure-${randomUUID()}@example.test`);
    try {
      const request = await db.accountClosureRequest.create({
        data: { userId: user.id },
      });
      expect(request.status).toBe('PENDING');
      expect(request.attempts).toBe(0);

      const indexes = await db.$queryRaw<
        Array<{ indexname: string; indexdef: string }>
      >`
        SELECT indexname, indexdef FROM pg_indexes
        WHERE tablename = 'Job'
          AND indexname IN ('Job_title_trgm_idx', 'Job_description_trgm_idx', 'Job_location_trgm_idx')
      `;
      expect(indexes).toHaveLength(3);
      expect(
        indexes.every((index) => index.indexdef.includes('gin_trgm_ops')),
      ).toBe(true);
    } finally {
      await db.user.delete({ where: { id: user.id } });
    }
  });
});

describe('PostgreSQL integration: account closure session boundary', () => {
  it('does not create a refresh session after account closure has started', async () => {
    const user = await createUser(
      `session-closure-${randomUUID()}@example.test`,
    );
    const auth = new AuthRepository(db as never);
    const tokenHash = `session-${randomUUID()}`;
    try {
      await expect(auth.requestAccountClosure(user.id)).resolves.toMatchObject({
        status: 'CLOSING',
      });

      await expect(
        auth.createSession(user.id, tokenHash, new Date(Date.now() + 60_000)),
      ).resolves.toBeNull();
      await expect(
        db.refreshToken.count({ where: { userId: user.id } }),
      ).resolves.toBe(0);
    } finally {
      await db.user.delete({ where: { id: user.id } });
    }
  });
});

describe('PostgreSQL integration: active chat session lookup', () => {
  it('returns only unexpired sessions belonging to active accounts', async () => {
    const suffix = randomUUID();
    const activeUser = await createUser(
      `active-session-${suffix}@example.test`,
    );
    const closingUser = await createUser(
      `closing-session-${suffix}@example.test`,
    );
    const auth = new AuthRepository(db as never);
    const future = new Date(Date.now() + 60_000);
    const past = new Date(Date.now() - 60_000);
    const [active, revoked, expired, closingAccount] = await Promise.all([
      db.refreshToken.create({
        data: {
          userId: activeUser.id,
          tokenHash: `active-${randomUUID()}`,
          expiresAt: future,
        },
      }),
      db.refreshToken.create({
        data: {
          userId: activeUser.id,
          tokenHash: `revoked-${randomUUID()}`,
          expiresAt: future,
          revokedAt: new Date(),
        },
      }),
      db.refreshToken.create({
        data: {
          userId: activeUser.id,
          tokenHash: `expired-${randomUUID()}`,
          expiresAt: past,
        },
      }),
      db.refreshToken.create({
        data: {
          userId: closingUser.id,
          tokenHash: `closing-${randomUUID()}`,
          expiresAt: future,
        },
      }),
    ]);
    try {
      await db.user.update({
        where: { id: closingUser.id },
        data: { accountStatus: 'CLOSING' },
      });

      await expect(
        auth.findActiveSessionIds([
          active.id,
          revoked.id,
          expired.id,
          closingAccount.id,
        ]),
      ).resolves.toEqual([active.id]);
    } finally {
      await db.user.deleteMany({
        where: { id: { in: [activeUser.id, closingUser.id] } },
      });
    }
  });
});

describe('PostgreSQL integration: review rating range', () => {
  it('blocks direct review writes outside the 1-to-5 rating scale', async () => {
    const suffix = randomUUID();
    const clientUser = await createUser(`review-client-${suffix}@example.test`);
    const freelancerUser = await createUser(
      `review-freelancer-${suffix}@example.test`,
    );
    let jobId: string | undefined;
    let proposalId: string | undefined;
    let contractId: string | undefined;
    try {
      const [client, freelancer] = await Promise.all([
        db.clientProfile.create({
          data: { userId: clientUser.id, companyName: 'Review integration' },
        }),
        db.freelancerProfile.create({ data: { userId: freelancerUser.id } }),
      ]);
      const job = await db.job.create({
        data: {
          clientProfileId: client.id,
          title: 'Review rating constraint fixture',
          description: 'Valid contract used to exercise the review check.',
          type: 'FIXED',
          status: 'IN_PROGRESS',
          currency: 'USD',
        },
      });
      jobId = job.id;
      const proposal = await db.proposal.create({
        data: {
          jobId: job.id,
          freelancerProfileId: freelancer.id,
          coverLetter: 'Integration fixture',
          bidAmount: 100,
          status: 'ACCEPTED',
        },
      });
      proposalId = proposal.id;
      const contract = await db.contract.create({
        data: {
          proposalId: proposal.id,
          jobId: job.id,
          clientProfileId: client.id,
          freelancerProfileId: freelancer.id,
          type: 'FIXED',
          fixedAmount: 100,
          status: 'COMPLETED',
        },
      });
      contractId = contract.id;

      for (const rating of [0, 6]) {
        await expect(
          db.review.create({
            data: {
              contractId: contract.id,
              reviewerUserId: clientUser.id,
              subjectUserId: freelancerUser.id,
              rating,
            },
          }),
        ).rejects.toThrow('Review_rating_range_check');
      }
    } finally {
      if (contractId)
        await db.contract.deleteMany({ where: { id: contractId } });
      if (proposalId)
        await db.proposal.deleteMany({ where: { id: proposalId } });
      if (jobId) await db.job.deleteMany({ where: { id: jobId } });
      await db.user.deleteMany({
        where: { id: { in: [clientUser.id, freelancerUser.id] } },
      });
    }
  });
});

describe('PostgreSQL integration: public job summary', () => {
  it('limits featured jobs and counts distinct hiring organizations', async () => {
    const [firstUser, secondUser, standaloneUser] = await Promise.all([
      createUser(`summary-a-${randomUUID()}@example.test`),
      createUser(`summary-b-${randomUUID()}@example.test`),
      createUser(`summary-c-${randomUUID()}@example.test`),
    ]);
    let jobIds: string[] = [];
    let organizationId: string | undefined;
    try {
      const organization = await db.organization.create({
        data: {
          slug: `summary-${randomUUID()}`,
          name: 'Summary Integration Company',
        },
      });
      organizationId = organization.id;
      const [firstClient, secondClient, standaloneClient] = await Promise.all([
        db.clientProfile.create({
          data: {
            userId: firstUser.id,
            companyName: organization.name,
            organizationId: organization.id,
          },
        }),
        db.clientProfile.create({
          data: {
            userId: secondUser.id,
            companyName: organization.name,
            organizationId: organization.id,
          },
        }),
        db.clientProfile.create({
          data: {
            userId: standaloneUser.id,
            companyName: 'Independent studio',
          },
        }),
      ]);
      const clients = [firstClient, secondClient, standaloneClient];
      const jobs = await Promise.all(
        clients.map((client, index) =>
          db.job.create({
            data: {
              clientProfileId: client.id,
              organizationId: client.organizationId,
              title: `Summary integration role ${index}`,
              description:
                'A production-like listing for summary endpoint tests.',
              type: 'FIXED',
              status: 'OPEN',
              isRemote: index === 0,
              publishedAt: new Date(Date.now() - index * 1000),
            },
          }),
        ),
      );
      jobIds = jobs.map((job) => job.id);

      const summary = await new MarketplaceRepository(db as never).jobSummary(
        1,
      );

      expect(summary.featuredJobs).toHaveLength(1);
      expect(summary.totals).toEqual({
        openJobs: 3,
        companies: 2,
        remoteJobs: 1,
      });
    } finally {
      await db.job.deleteMany({ where: { id: { in: jobIds } } });
      await db.user.deleteMany({
        where: { id: { in: [firstUser.id, secondUser.id, standaloneUser.id] } },
      });
      if (organizationId) {
        await db.organization.deleteMany({ where: { id: organizationId } });
      }
    }
  });
});

describe('PostgreSQL integration: job category field constraint', () => {
  it('rejects category-incompatible fields and accepts valid employment data', async () => {
    const user = await createUser(`job-category-${randomUUID()}@example.test`);
    let jobId: string | undefined;
    try {
      const client = await db.clientProfile.create({
        data: { userId: user.id, companyName: 'Category integration test' },
      });
      const base = {
        clientProfileId: client.id,
        title: 'Category invariant integration test',
        description: 'Verifies category-specific fields at the database layer.',
        type: 'FIXED' as const,
      };

      await expect(
        db.job.create({
          data: { ...base, category: 'FREELANCE', salaryMin: 100 },
        }),
      ).rejects.toThrow();
      await expect(
        db.job.create({
          data: { ...base, category: 'FREELANCE', currency: 'VND' },
        }),
      ).rejects.toThrow();
      await expect(
        db.job.create({
          data: {
            ...base,
            category: 'EMPLOYMENT',
            employmentType: 'FULL_TIME',
            budgetMin: 100,
          },
        }),
      ).rejects.toThrow();

      const validJob = await db.job.create({
        data: {
          ...base,
          category: 'EMPLOYMENT',
          employmentType: 'FULL_TIME',
          currency: 'VND',
          salaryMin: 20_000_000,
          salaryMax: 35_000_000,
        },
      });
      jobId = validJob.id;
      expect(validJob.category).toBe('EMPLOYMENT');
      expect(validJob.employmentType).toBe('FULL_TIME');

      const constraints = await db.$queryRaw<
        Array<{ conname: string; convalidated: boolean }>
      >`
        SELECT conname, convalidated
        FROM pg_constraint
        WHERE conname IN (
          'Job_category_fields_check',
          'Job_freelance_currency_usd_check'
        )
        ORDER BY conname
      `;
      expect(constraints).toEqual([
        { conname: 'Job_category_fields_check', convalidated: false },
        { conname: 'Job_freelance_currency_usd_check', convalidated: false },
      ]);
    } finally {
      if (jobId) await db.job.deleteMany({ where: { id: jobId } });
      await db.user.deleteMany({ where: { id: user.id } });
    }
  });
});

describe('PostgreSQL integration: concurrent marketplace award', () => {
  it('creates one contract when the same accepted proposal is awarded concurrently', async () => {
    const suffix = randomUUID();
    const client = await createUser(`award-client-${suffix}@example.test`);
    const freelancer = await createUser(
      `award-freelancer-${suffix}@example.test`,
    );
    let jobId: string | undefined;
    let contractId: string | undefined;
    try {
      const [clientProfile, freelancerProfile] = await Promise.all([
        db.clientProfile.create({
          data: { userId: client.id, companyName: 'Test client' },
        }),
        db.freelancerProfile.create({
          data: { userId: freelancer.id, headline: 'Test freelancer' },
        }),
      ]);
      const job = await db.job.create({
        data: {
          clientProfileId: clientProfile.id,
          title: 'Concurrent award test',
          description:
            'A test job used to verify one contract per job under concurrent accepts.',
          type: 'FIXED',
          status: 'OPEN',
        },
      });
      jobId = job.id;
      const proposal = await db.proposal.create({
        data: {
          jobId: job.id,
          freelancerProfileId: freelancerProfile.id,
          coverLetter:
            'I can deliver this test project and document the result.',
          bidAmount: 100,
          currency: 'USD',
        },
      });
      const repository = new ProposalsRepository(db as never);
      const input = {
        proposalId: proposal.id,
        jobId: job.id,
        clientProfileId: clientProfile.id,
        freelancerProfileId: freelancerProfile.id,
        freelancerUserId: freelancer.id,
        clientUserId: client.id,
        expectedOfferVersion: 0,
        amount: 100,
        currency: 'USD',
        type: 'FIXED' as const,
      };
      const outcomes = await Promise.all([
        repository.award(input),
        repository.award(input),
      ]);
      const winner = outcomes.find((outcome) => outcome !== null);
      expect(winner).toBeDefined();
      contractId = winner?.contract.id;
      expect(outcomes.filter(Boolean)).toHaveLength(1);
      expect(await db.contract.count({ where: { jobId: job.id } })).toBe(1);
      expect(await db.conversation.count({ where: { contractId } })).toBe(1);
      expect(
        (await db.job.findUniqueOrThrow({ where: { id: job.id } })).status,
      ).toBe('IN_PROGRESS');
    } finally {
      if (jobId) {
        await db.conversation.deleteMany({ where: { contract: { jobId } } });
        await db.contract.deleteMany({ where: { jobId } });
        await db.proposal.deleteMany({ where: { jobId } });
        await db.job.deleteMany({ where: { id: jobId } });
      }
      await db.user.deleteMany({
        where: { id: { in: [client.id, freelancer.id] } },
      });
    }
  });
});

describe('PostgreSQL integration: one pending Stripe checkout per milestone', () => {
  it('allows one concurrent pending payment and permits retry after failure', async () => {
    const suffix = randomUUID();
    const client = await createUser(`checkout-client-${suffix}@example.test`);
    const freelancer = await createUser(
      `checkout-freelancer-${suffix}@example.test`,
    );
    let jobId: string | undefined;
    let proposalId: string | undefined;
    let contractId: string | undefined;
    let milestoneId: string | undefined;
    try {
      const [clientProfile, freelancerProfile] = await Promise.all([
        db.clientProfile.create({
          data: {
            userId: client.id,
            companyName: 'Checkout integration client',
          },
        }),
        db.freelancerProfile.create({
          data: {
            userId: freelancer.id,
            headline: 'Checkout integration freelancer',
          },
        }),
      ]);
      const job = await db.job.create({
        data: {
          clientProfileId: clientProfile.id,
          title: 'Checkout concurrency test',
          description: 'A job used to verify pending payment uniqueness.',
          type: 'FIXED',
          category: 'FREELANCE',
          currency: 'USD',
          status: 'IN_PROGRESS',
        },
      });
      jobId = job.id;
      const proposal = await db.proposal.create({
        data: {
          jobId: job.id,
          freelancerProfileId: freelancerProfile.id,
          coverLetter: 'Integration checkout proposal.',
          bidAmount: 100,
          currency: 'USD',
        },
      });
      proposalId = proposal.id;
      const contract = await db.contract.create({
        data: {
          proposalId: proposal.id,
          jobId: job.id,
          clientProfileId: clientProfile.id,
          freelancerProfileId: freelancerProfile.id,
          type: 'FIXED',
          fixedAmount: 100,
          currency: 'USD',
        },
      });
      contractId = contract.id;
      const milestone = await db.milestone.create({
        data: {
          contractId: contract.id,
          title: 'First milestone',
          amount: 100,
        },
      });
      milestoneId = milestone.id;

      const attempts = await Promise.allSettled([
        db.payment.create({
          data: {
            userId: client.id,
            milestoneId: milestone.id,
            amount: 100,
            idempotencyKey: `checkout-a-${suffix}`,
          },
        }),
        db.payment.create({
          data: {
            userId: client.id,
            milestoneId: milestone.id,
            amount: 100,
            idempotencyKey: `checkout-b-${suffix}`,
          },
        }),
      ]);
      expect(
        attempts.filter((attempt) => attempt.status === 'fulfilled'),
      ).toHaveLength(1);
      expect(
        attempts.filter((attempt) => attempt.status === 'rejected'),
      ).toHaveLength(1);
      expect(
        await db.payment.count({ where: { milestoneId: milestone.id } }),
      ).toBe(1);

      await db.payment.updateMany({
        where: { milestoneId: milestone.id, status: 'PENDING' },
        data: { status: 'FAILED' },
      });
      const retry = await db.payment.create({
        data: {
          userId: client.id,
          milestoneId: milestone.id,
          amount: 100,
          idempotencyKey: `checkout-retry-${suffix}`,
        },
      });
      expect(retry.status).toBe('PENDING');
      await expect(
        db.payment.create({
          data: {
            userId: client.id,
            milestoneId: milestone.id,
            amount: 100,
            idempotencyKey: `checkout-extra-${suffix}`,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });
    } finally {
      if (milestoneId)
        await db.payment.deleteMany({ where: { milestoneId: milestoneId } });
      if (contractId) await db.milestone.deleteMany({ where: { contractId } });
      if (contractId)
        await db.contract.deleteMany({ where: { id: contractId } });
      if (proposalId)
        await db.proposal.deleteMany({ where: { id: proposalId } });
      if (jobId) await db.job.deleteMany({ where: { id: jobId } });
      await db.user.deleteMany({
        where: { id: { in: [client.id, freelancer.id] } },
      });
    }
  });
});

describe('PostgreSQL integration: concurrent hiring status updates', () => {
  it('allows only one update based on the same prior application status', async () => {
    const suffix = randomUUID();
    const employer = await createUser(`hiring-employer-${suffix}@example.test`);
    const applicant = await createUser(
      `hiring-applicant-${suffix}@example.test`,
    );
    let jobId: string | undefined;
    let applicationId: string | undefined;
    try {
      const client = await db.clientProfile.create({
        data: { userId: employer.id, companyName: 'Hiring integration test' },
      });
      const job = await db.job.create({
        data: {
          clientProfileId: client.id,
          title: 'Concurrent hiring status test',
          description: 'Verifies compare-and-swap application transitions.',
          type: 'FIXED',
          category: 'EMPLOYMENT',
          employmentType: 'FULL_TIME',
          status: 'OPEN',
        },
      });
      jobId = job.id;
      const application = await db.hiringApplication.create({
        data: {
          jobId: job.id,
          applicantUserId: applicant.id,
          coverLetter: 'Integration test application.',
        },
      });
      applicationId = application.id;

      let readers = 0;
      let releaseReaders!: () => void;
      const bothRead = new Promise<void>((resolve) => {
        releaseReaders = resolve;
      });
      const hiringApplication = {
        findUnique: async (
          args: Parameters<typeof db.hiringApplication.findUnique>[0],
        ) => {
          const result = await db.hiringApplication.findUnique(args);
          if (readers < 2) {
            readers += 1;
            if (readers === 2) releaseReaders();
            await bothRead;
          }
          return result;
        },
        updateMany: db.hiringApplication.updateMany.bind(db.hiringApplication),
        findUniqueOrThrow: db.hiringApplication.findUniqueOrThrow.bind(
          db.hiringApplication,
        ),
      };
      const service = new HiringService({ hiringApplication } as never);
      const outcomes = await Promise.allSettled([
        service.updateStatus(
          employer.id,
          application.id,
          ApplicationStatus.REVIEWING,
        ),
        service.updateStatus(
          employer.id,
          application.id,
          ApplicationStatus.HIRED,
        ),
      ]);

      expect(
        outcomes.filter(({ status }) => status === 'fulfilled'),
      ).toHaveLength(1);
      const rejected = outcomes.find(({ status }) => status === 'rejected');
      expect(rejected?.status).toBe('rejected');
      if (rejected?.status !== 'rejected')
        throw new Error('Expected the stale update to be rejected.');
      expect(rejected.reason).toBeInstanceOf(ConflictException);

      const stored = await db.hiringApplication.findUniqueOrThrow({
        where: { id: application.id },
      });
      expect(['REVIEWING', 'HIRED']).toContain(stored.status);
    } finally {
      if (applicationId) {
        await db.hiringApplication.deleteMany({
          where: { id: applicationId },
        });
      }
      if (jobId) await db.job.deleteMany({ where: { id: jobId } });
      await db.user.deleteMany({
        where: { id: { in: [employer.id, applicant.id] } },
      });
    }
  });
});

describe('PostgreSQL integration: application versus job cancellation', () => {
  it('rechecks the job under lock when the initial open-job read becomes stale', async () => {
    const suffix = randomUUID();
    const employer = await createUser(
      `apply-race-employer-${suffix}@example.test`,
    );
    const applicant = await createUser(
      `apply-race-applicant-${suffix}@example.test`,
    );
    let jobId: string | undefined;
    try {
      const client = await db.clientProfile.create({
        data: {
          userId: employer.id,
          companyName: 'Apply race integration test',
        },
      });
      const job = await db.job.create({
        data: {
          clientProfileId: client.id,
          title: 'Apply versus cancellation race',
          description: 'Verifies stale open-job reads cannot insert later.',
          type: 'FIXED',
          category: 'EMPLOYMENT',
          employmentType: 'FULL_TIME',
          currency: 'VND',
          salaryMin: 20_000_000,
          salaryMax: 30_000_000,
          status: 'OPEN',
        },
      });
      jobId = job.id;
      const marketplace = new MarketplaceRepository(db as never);
      const service = new HiringService({
        job: {
          findFirst: async (args: Parameters<typeof db.job.findFirst>[0]) => {
            const staleOpenJob = await db.job.findFirst(args);
            if (staleOpenJob) await marketplace.cancelJob(job.id, employer.id);
            return staleOpenJob;
          },
        },
        clientProfile: {
          findUnique: db.clientProfile.findUnique.bind(db.clientProfile),
        },
        freelancerProfile: {
          findUnique: db.freelancerProfile.findUnique.bind(
            db.freelancerProfile,
          ),
        },
        resume: { findFirst: db.resume.findFirst.bind(db.resume) },
        $transaction: db.$transaction.bind(db),
      } as never);

      await expect(
        service.apply(applicant.id, job.id, {
          coverLetter: 'I would like to apply.',
          desiredLocation: 'Hà Nội',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(
        await db.hiringApplication.count({ where: { jobId: job.id } }),
      ).toBe(0);
      expect(
        (await db.job.findUniqueOrThrow({ where: { id: job.id } })).status,
      ).toBe('CANCELLED');
    } finally {
      if (jobId) await db.job.deleteMany({ where: { id: jobId } });
      await db.user.deleteMany({
        where: { id: { in: [employer.id, applicant.id] } },
      });
    }
  });
});
