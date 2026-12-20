import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'node:crypto';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { PaymentsService, verifyStripeWebhook } from '../payments.service';

describe('PaymentsService security', () => {
  const webhookSecret = 'whsec-integration-test-secret';
  const configWith = (values: Record<string, string>) =>
    ({ get: (key: string) => values[key] }) as unknown as ConfigService;

  it('rejects live Stripe keys before looking up a milestone', async () => {
    const findMilestone = jest.fn();
    const db = {
      milestone: { findUnique: findMilestone },
    } as unknown as PrismaService;
    const service = new PaymentsService(
      db,
      configWith({ STRIPE_SECRET_KEY: 'sk_live_example_only_not_real' }),
    );

    await expect(
      service.createMilestoneCheckout('user-1', 'milestone-1', 'idem-1'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(findMilestone).not.toHaveBeenCalled();
  });

  it("blocks a caller from funding another employer's milestone", async () => {
    const findMilestone = jest.fn().mockResolvedValue({
      id: 'milestone-1',
      status: 'PENDING',
      amount: 100,
      contract: {
        currency: 'USD',
        client: { userId: 'owner-1' },
        job: { title: 'Test job' },
      },
    });
    const db = {
      milestone: { findUnique: findMilestone },
    } as unknown as PrismaService;
    const service = new PaymentsService(
      db,
      configWith({ STRIPE_SECRET_KEY: 'sk_test_only' }),
    );

    await expect(
      service.createMilestoneCheckout('attacker-1', 'milestone-1', 'idem-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects legacy VND milestones because freelance escrow is USD-only', async () => {
    const findMilestone = jest.fn().mockResolvedValue({
      id: 'milestone-vnd',
      status: 'PENDING',
      amount: 100,
      contract: {
        status: 'ACTIVE',
        currency: 'VND',
        client: { userId: 'owner-1' },
        job: { title: 'Legacy VND contract' },
      },
    });
    const createPayment = jest.fn();
    const db = {
      milestone: { findUnique: findMilestone },
      payment: { create: createPayment, findUnique: jest.fn() },
    } as unknown as PrismaService;
    const service = new PaymentsService(
      db,
      configWith({ STRIPE_SECRET_KEY: 'sk_test_only' }),
    );

    await expect(
      service.createMilestoneCheckout('owner-1', 'milestone-vnd', 'idem-vnd'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(createPayment).not.toHaveBeenCalled();
  });

  it('rejects checkout for a cancelled contract before creating a Payment', async () => {
    const findMilestone = jest.fn().mockResolvedValue({
      id: 'milestone-cancelled',
      status: 'PENDING',
      amount: 100,
      contract: {
        status: 'CANCELLED',
        currency: 'USD',
        client: { userId: 'owner-1' },
        job: { title: 'Cancelled job' },
      },
    });
    const createPayment = jest.fn();
    const db = {
      milestone: { findUnique: findMilestone },
      payment: { create: createPayment },
    } as unknown as PrismaService;
    const service = new PaymentsService(
      db,
      configWith({ STRIPE_SECRET_KEY: 'sk_test_only' }),
    );

    await expect(
      service.createMilestoneCheckout(
        'owner-1',
        'milestone-cancelled',
        'idem-cancelled',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(createPayment).not.toHaveBeenCalled();
  });

  it('validates Stripe minimums before creating a pending Payment', async () => {
    const createPayment = jest.fn();
    const transaction = jest.fn();
    const db = {
      milestone: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'milestone-small',
          status: 'PENDING',
          amount: 0.01,
          contract: {
            status: 'ACTIVE',
            currency: 'USD',
            client: { userId: 'owner-1' },
            job: { title: 'Small milestone' },
          },
        }),
      },
      payment: { create: createPayment },
      $transaction: transaction,
    } as unknown as PrismaService;
    const service = new PaymentsService(
      db,
      configWith({ STRIPE_SECRET_KEY: 'sk_test_only' }),
    );

    await expect(
      service.createMilestoneCheckout(
        'owner-1',
        'milestone-small',
        'idem-small',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(createPayment).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });

  it('does not open a second checkout while another payment is pending', async () => {
    const existingPayment = {
      id: 'payment-existing',
      userId: 'owner-1',
      milestoneId: 'milestone-1',
      amount: 100,
      currency: 'USD',
      status: 'PENDING',
    };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          contractStatus: 'ACTIVE',
          contractCurrency: 'USD',
          milestoneStatus: 'PENDING',
          amount: '100.00',
        },
      ]),
      payment: {
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockResolvedValue(existingPayment),
        create: jest.fn(),
      },
    };
    const db = {
      milestone: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'milestone-1',
          status: 'PENDING',
          amount: 100,
          contract: {
            status: 'ACTIVE',
            currency: 'USD',
            client: { userId: 'owner-1' },
            job: { title: 'Test job' },
          },
        }),
      },
      $transaction: jest.fn(
        (operation: (transaction: typeof tx) => Promise<unknown>) =>
          operation(tx),
      ),
      payment: { findUnique: jest.fn() },
    } as unknown as PrismaService;
    const service = new PaymentsService(
      db,
      configWith({ STRIPE_SECRET_KEY: 'sk_test_only' }),
    );

    await expect(
      service.createMilestoneCheckout('owner-1', 'milestone-1', 'idem-new'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it('marks an expired Stripe session failed instead of replaying its idempotency key', async () => {
    const expiredPayment = {
      id: 'payment-expired',
      userId: 'owner-1',
      milestoneId: 'milestone-1',
      amount: 100,
      currency: 'USD',
      status: 'PENDING',
      stripeCheckoutSessionId: 'cs-expired',
    };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          contractStatus: 'ACTIVE',
          contractCurrency: 'USD',
          milestoneStatus: 'PENDING',
          amount: '100.00',
        },
      ]),
      payment: {
        findUnique: jest.fn().mockResolvedValue(expiredPayment),
        findFirst: jest.fn(),
        create: jest.fn(),
      },
    };
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const db = {
      milestone: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'milestone-1',
          status: 'PENDING',
          amount: 100,
          contract: {
            status: 'ACTIVE',
            currency: 'USD',
            client: { userId: 'owner-1' },
            job: { title: 'Test job' },
          },
        }),
      },
      $transaction: jest.fn(
        (operation: (transaction: typeof tx) => Promise<unknown>) =>
          operation(tx),
      ),
      payment: { updateMany },
    } as unknown as PrismaService;
    const service = new PaymentsService(
      db,
      configWith({ STRIPE_SECRET_KEY: 'sk_test_only' }),
    );
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(
          JSON.stringify({ id: 'cs-expired', url: null, status: 'expired' }),
          { status: 200 },
        ),
      );

    try {
      await expect(
        service.createMilestoneCheckout(
          'owner-1',
          'milestone-1',
          'idem-original',
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(updateMany).toHaveBeenCalledWith({
        where: { id: 'payment-expired', status: 'PENDING' },
        data: { status: 'FAILED' },
      });
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('rejects expired webhook signatures and accepts a valid signed payload', () => {
    const payload = Buffer.from(
      JSON.stringify({
        id: 'evt-test',
        type: 'checkout.session.completed',
        data: { object: { id: 'cs-test', url: null } },
      }),
    );
    const now = Math.floor(Date.now() / 1000);
    const makeSignature = (timestamp: number) => {
      const digest = createHmac('sha256', webhookSecret)
        .update(`${timestamp}.${payload.toString('utf8')}`)
        .digest('hex');
      return `t=${timestamp},v1=${digest}`;
    };
    const config = configWith({ STRIPE_WEBHOOK_SECRET: webhookSecret });

    expect(verifyStripeWebhook(config, payload, makeSignature(now)).id).toBe(
      'evt-test',
    );
    expect(() =>
      verifyStripeWebhook(config, payload, makeSignature(now - 1000)),
    ).toThrow(BadRequestException);
  });

  it('treats a replayed Stripe event id as an acknowledged duplicate', async () => {
    const duplicateError = Object.assign(new Error('duplicate event'), {
      code: 'P2002',
    });
    const transaction = {
      stripeWebhookEvent: {
        create: jest.fn(() => Promise.reject(duplicateError)),
      },
    };
    const db = {
      $transaction: jest.fn(
        (operation: (tx: typeof transaction) => Promise<unknown>) =>
          operation(transaction),
      ),
    } as unknown as PrismaService;
    const service = new PaymentsService(db, configWith({}));
    const event = {
      id: 'evt-replayed',
      type: 'checkout.session.completed',
      data: { object: { id: 'cs-test', url: null } },
    };

    await expect(service.handleStripeEvent(event)).resolves.toEqual({
      received: true,
      duplicate: true,
    });
  });

  it('records a paid checkout but does not fund a milestone after contract cancellation', async () => {
    const paymentUpdates: Array<{ data: { status: string } }> = [];
    const tx = {
      stripeWebhookEvent: { create: jest.fn().mockResolvedValue({}) },
      payment: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'payment-1',
          userId: 'owner-1',
          milestoneId: 'milestone-1',
          amount: 100,
          currency: 'USD',
          status: 'PENDING',
          stripeCheckoutSessionId: 'cs-paid',
        }),
        update: jest.fn((input: { data: { status: string } }) => {
          paymentUpdates.push(input);
          return {};
        }),
      },
      $queryRaw: jest.fn().mockResolvedValue([
        {
          contractStatus: 'CANCELLED',
          contractCurrency: 'USD',
          milestoneStatus: 'PENDING',
          amount: '100.00',
        },
      ]),
      milestone: { updateMany: jest.fn() },
    };
    const db = {
      $transaction: jest.fn(
        (operation: (transaction: typeof tx) => Promise<unknown>) =>
          operation(tx),
      ),
    } as unknown as PrismaService;
    const service = new PaymentsService(db, configWith({}));

    await expect(
      service.handleStripeEvent({
        id: 'evt-paid-after-cancel',
        type: 'checkout.session.completed',
        data: {
          object: {
            id: 'cs-paid',
            url: null,
            payment_status: 'paid',
            amount_total: 10_000,
            currency: 'usd',
            metadata: {
              paymentId: 'payment-1',
              userId: 'owner-1',
              milestoneId: 'milestone-1',
            },
          },
        },
      }),
    ).resolves.toEqual({ received: true, duplicate: false });
    expect(tx.milestone.updateMany).not.toHaveBeenCalled();
    expect(paymentUpdates[0]?.data.status).toBe('SUCCEEDED');
  });

  it('funds an active USD milestone only when the paid session matches its payment', async () => {
    const paymentUpdates: Array<{ data: { status: string } }> = [];
    const tx = {
      stripeWebhookEvent: { create: jest.fn().mockResolvedValue({}) },
      payment: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'payment-1',
          userId: 'owner-1',
          milestoneId: 'milestone-1',
          amount: 100,
          currency: 'USD',
          status: 'PENDING',
          stripeCheckoutSessionId: 'cs-paid',
        }),
        update: jest.fn((input: { data: { status: string } }) => {
          paymentUpdates.push(input);
          return {};
        }),
      },
      $queryRaw: jest.fn().mockResolvedValue([
        {
          contractStatus: 'ACTIVE',
          contractCurrency: 'USD',
          milestoneStatus: 'PENDING',
          amount: '100.00',
        },
      ]),
      milestone: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const db = {
      $transaction: jest.fn(
        (operation: (transaction: typeof tx) => Promise<unknown>) =>
          operation(tx),
      ),
    } as unknown as PrismaService;
    const service = new PaymentsService(db, configWith({}));

    await expect(
      service.handleStripeEvent({
        id: 'evt-valid-paid',
        type: 'checkout.session.completed',
        data: {
          object: {
            id: 'cs-paid',
            url: null,
            payment_status: 'paid',
            amount_total: 10_000,
            currency: 'usd',
            metadata: {
              paymentId: 'payment-1',
              userId: 'owner-1',
              milestoneId: 'milestone-1',
            },
          },
        },
      }),
    ).resolves.toEqual({ received: true, duplicate: false });
    expect(tx.milestone.updateMany).toHaveBeenCalledWith({
      where: { id: 'milestone-1', status: 'PENDING' },
      data: { status: 'FUNDED' },
    });
    expect(paymentUpdates[0]?.data.status).toBe('SUCCEEDED');
  });
});
