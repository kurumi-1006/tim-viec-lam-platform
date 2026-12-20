import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ContractStatus, MilestoneStatus, PaymentStatus } from '@prisma/client';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../infrastructure/database/prisma.service';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly db: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async createMilestoneCheckout(
    userId: string,
    milestoneId: string,
    idempotencyKey?: string,
  ) {
    if (!idempotencyKey || idempotencyKey.length > 100)
      throw new BadRequestException(
        'A valid Idempotency-Key header is required.',
      );
    const stripeKey = this.stripeKey();
    const milestone = await this.db.milestone.findUnique({
      where: { id: milestoneId },
      include: { contract: { include: { client: true, job: true } } },
    });
    if (!milestone) throw new NotFoundException();
    if (milestone.contract.client.userId !== userId)
      throw new ForbiddenException();
    if (milestone.contract.status !== ContractStatus.ACTIVE)
      throw new ConflictException('Only active contracts can be funded.');
    if (milestone.status !== 'PENDING')
      throw new ConflictException('Only pending milestones can be funded.');
    const amount = Number(milestone.amount);
    if (!Number.isFinite(amount) || amount <= 0)
      throw new BadRequestException('Milestone amount is invalid.');
    if (milestone.contract.currency.toUpperCase() !== 'USD')
      throw new BadRequestException('Freelance milestone escrow is USD-only.');
    const stripeUnitAmount = stripeAmount(amount);
    const currency = 'usd';
    const payment = await this.getOrCreatePayment(
      userId,
      milestoneId,
      amount,
      currency.toUpperCase(),
      idempotencyKey,
    );
    if (payment.stripeCheckoutSessionId) {
      const current = await stripeRequest<StripeSession>(
        stripeKey,
        'GET',
        `/checkout/sessions/${payment.stripeCheckoutSessionId}`,
      );
      if (current.status === 'complete')
        throw new ConflictException('This checkout has already completed.');
      if (current.status === 'expired') {
        await this.db.payment.updateMany({
          where: { id: payment.id, status: PaymentStatus.PENDING },
          data: { status: PaymentStatus.FAILED },
        });
        throw new ConflictException(
          'This checkout expired. Start a new checkout with a new Idempotency-Key.',
        );
      }
      if (current.url)
        return {
          id: payment.id,
          checkoutUrl: current.url,
          status: payment.status,
        };
    }
    const baseUrl = this.config.get<string>('WEB_URL', 'http://localhost:3001');
    const form = new URLSearchParams();
    form.set('mode', 'payment');
    form.set('payment_method_types[0]', 'card');
    form.set('client_reference_id', payment.id);
    form.set('metadata[paymentId]', payment.id);
    form.set('metadata[milestoneId]', milestoneId);
    form.set('metadata[userId]', userId);
    form.set('line_items[0][quantity]', '1');
    form.set('line_items[0][price_data][currency]', currency);
    form.set(
      'line_items[0][price_data][unit_amount]',
      String(stripeUnitAmount),
    );
    form.set(
      'line_items[0][price_data][product_data][name]',
      `Tìm Việc Làm milestone: ${milestone.title}`,
    );
    form.set(
      'line_items[0][price_data][product_data][description]',
      milestone.contract.job.title.slice(0, 200),
    );
    form.set(
      'success_url',
      `${baseUrl}/dashboard?payment=success&session_id={CHECKOUT_SESSION_ID}`,
    );
    form.set('cancel_url', `${baseUrl}/dashboard?payment=cancelled`);
    const session = await stripeRequest<StripeSession>(
      stripeKey,
      'POST',
      '/checkout/sessions',
      form,
      `timvieclam-${payment.id}`,
    );
    await this.db.payment.update({
      where: { id: payment.id },
      data: { stripeCheckoutSessionId: session.id },
    });
    return { id: payment.id, checkoutUrl: session.url, status: payment.status };
  }

  async handleStripeEvent(event: StripeEvent) {
    try {
      await this.db.$transaction(async (tx) => {
        await tx.stripeWebhookEvent.create({
          data: { eventId: event.id, eventType: event.type },
        });
        if (event.type === 'checkout.session.completed') {
          const session = event.data.object;
          if (session.payment_status !== 'paid') return;
          const paymentId = session.metadata?.paymentId;
          if (!paymentId) return;
          const payment = await tx.payment.findUnique({
            where: { id: paymentId },
          });
          if (!payment || payment.status === PaymentStatus.SUCCEEDED) return;
          if (
            payment.stripeCheckoutSessionId &&
            payment.stripeCheckoutSessionId !== session.id
          )
            throw new ConflictException(
              'Checkout session does not match the payment.',
            );
          if (payment.milestoneId) {
            const [locked] = await tx.$queryRaw<
              Array<{
                contractStatus: string;
                contractCurrency: string;
                milestoneStatus: string;
                amount: string;
              }>
            >`
              SELECT c."status"::text AS "contractStatus",
                     c."currency" AS "contractCurrency",
                     m."status"::text AS "milestoneStatus",
                     m."amount"::text AS "amount"
              FROM "Milestone" m
              JOIN "Contract" c ON c."id" = m."contractId"
              WHERE m."id" = ${payment.milestoneId}::uuid
              FOR UPDATE OF c, m
            `;
            const expectedAmount = Math.round(Number(payment.amount) * 100);
            const checkoutMatchesPayment =
              payment.currency.toUpperCase() === 'USD' &&
              session.currency?.toUpperCase() === 'USD' &&
              session.amount_total === expectedAmount &&
              session.metadata?.userId === payment.userId &&
              session.metadata?.milestoneId === payment.milestoneId;
            if (
              locked &&
              locked.contractStatus === ContractStatus.ACTIVE &&
              locked.contractCurrency.toUpperCase() === 'USD' &&
              locked.milestoneStatus === MilestoneStatus.PENDING &&
              Number(locked.amount) === Number(payment.amount) &&
              checkoutMatchesPayment
            ) {
              await tx.milestone.updateMany({
                where: {
                  id: payment.milestoneId,
                  status: MilestoneStatus.PENDING,
                },
                data: { status: MilestoneStatus.FUNDED },
              });
            }
          }
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: PaymentStatus.SUCCEEDED,
              stripeCheckoutSessionId: session.id,
              stripePaymentIntentId:
                typeof session.payment_intent === 'string'
                  ? session.payment_intent
                  : undefined,
            },
          });
        } else if (
          event.type === 'checkout.session.async_payment_failed' ||
          event.type === 'checkout.session.expired'
        ) {
          const session = event.data.object;
          const paymentId = session.metadata?.paymentId;
          if (paymentId)
            await tx.payment.updateMany({
              where: { id: paymentId, status: PaymentStatus.PENDING },
              data: {
                status: PaymentStatus.FAILED,
                stripeCheckoutSessionId: session.id,
              },
            });
        }
      });
      return { received: true, duplicate: false };
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002')
        return { received: true, duplicate: true };
      throw error;
    }
  }

  async listMine(userId: string) {
    return this.db.payment.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        milestoneId: true,
        amount: true,
        currency: true,
        status: true,
        createdAt: true,
      },
    });
  }

  private async getOrCreatePayment(
    userId: string,
    milestoneId: string,
    amount: number,
    currency: string,
    idempotencyKey: string,
  ) {
    try {
      return await this.db.$transaction(async (tx) => {
        const [locked] = await tx.$queryRaw<
          Array<{
            contractStatus: string;
            contractCurrency: string;
            milestoneStatus: string;
            amount: string;
          }>
        >`
          SELECT c."status"::text AS "contractStatus",
                 c."currency" AS "contractCurrency",
                 m."status"::text AS "milestoneStatus",
                 m."amount"::text AS "amount"
          FROM "Milestone" m
          JOIN "Contract" c ON c."id" = m."contractId"
          WHERE m."id" = ${milestoneId}::uuid
          FOR UPDATE OF c, m
        `;
        if (!locked) throw new NotFoundException();
        if (
          locked.contractStatus !== ContractStatus.ACTIVE ||
          locked.contractCurrency.toUpperCase() !== 'USD'
        )
          throw new ConflictException(
            'Only active USD contracts can be funded.',
          );
        if (
          locked.milestoneStatus !== MilestoneStatus.PENDING ||
          Number(locked.amount) !== amount
        )
          throw new ConflictException(
            'The milestone changed. Reload it before starting checkout.',
          );

        const existing = await tx.payment.findUnique({
          where: { idempotencyKey },
        });
        if (existing) {
          if (
            existing.userId !== userId ||
            existing.milestoneId !== milestoneId ||
            Number(existing.amount) !== amount ||
            existing.currency !== currency
          )
            throw new ConflictException(
              'Idempotency-Key was already used for a different payment.',
            );
          if (existing.status !== PaymentStatus.PENDING)
            throw new ConflictException(
              'This payment has already been processed.',
            );
          return existing;
        }

        const pending = await tx.payment.findFirst({
          where: { milestoneId, status: PaymentStatus.PENDING },
        });
        if (pending)
          throw new ConflictException(
            'A checkout is already pending for this milestone.',
          );

        return tx.payment.create({
          data: { userId, milestoneId, amount, currency, idempotencyKey },
        });
      });
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002') throw error;
      const raced = await this.db.payment.findUnique({
        where: { idempotencyKey },
      });
      if (
        !raced ||
        raced.userId !== userId ||
        raced.milestoneId !== milestoneId ||
        Number(raced.amount) !== amount ||
        raced.currency !== currency ||
        raced.status !== PaymentStatus.PENDING
      )
        throw new ConflictException(
          'This payment request conflicts with another request.',
        );
      return raced;
    }
  }

  private stripeKey() {
    const key = this.config.get<string>('STRIPE_SECRET_KEY');
    if (!key || !key.startsWith('sk_test_'))
      throw new ServiceUnavailableException(
        'Stripe test mode is not configured.',
      );
    return key;
  }
}

function stripeAmount(amount: number) {
  const result = Math.round(amount * 100);
  if (!Number.isSafeInteger(result) || result < 50)
    throw new BadRequestException(
      'Payment amount is below the Stripe test minimum.',
    );
  return result;
}

export function verifyStripeWebhook(
  config: ConfigService,
  rawBody: Buffer | undefined,
  signature: string | undefined,
): StripeEvent {
  const secret = config.get<string>('STRIPE_WEBHOOK_SECRET');
  if (!secret || !rawBody || !signature)
    throw new BadRequestException('Stripe webhook signature is missing.');
  const parts: Record<string, string> = {};
  for (const entry of signature.split(',')) {
    const [key, value] = entry.split('=', 2);
    if (key && value) parts[key] = value;
  }
  const timestamp = Number(parts.t);
  const supplied = parts.v1;
  if (
    !Number.isInteger(timestamp) ||
    Math.abs(Date.now() / 1000 - timestamp) > 300 ||
    !supplied
  )
    throw new BadRequestException(
      'Stripe webhook signature is invalid or expired.',
    );
  const expected = createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody.toString('utf8')}`)
    .digest('hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  const suppliedBuffer = Buffer.from(supplied, 'hex');
  if (
    expectedBuffer.length !== suppliedBuffer.length ||
    !timingSafeEqual(expectedBuffer, suppliedBuffer)
  )
    throw new BadRequestException('Stripe webhook signature is invalid.');
  try {
    return JSON.parse(rawBody.toString('utf8')) as StripeEvent;
  } catch {
    throw new BadRequestException('Stripe webhook payload is invalid.');
  }
}

type StripeSession = {
  id: string;
  url: string | null;
  status?: string;
  payment_status?: string;
  payment_intent?: string | null;
  amount_total?: number | null;
  currency?: string | null;
  metadata?: Record<string, string>;
};
type StripeEvent = {
  id: string;
  type: string;
  data: { object: StripeSession };
};

async function stripeRequest<T>(
  key: string,
  method: 'GET' | 'POST',
  path: string,
  body?: URLSearchParams,
  idempotencyKey?: string,
): Promise<T> {
  const response = await fetch(`https://api.stripe.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body,
  });
  const payload = (await response.json().catch(() => null)) as {
    error?: { message?: string };
  } | null;
  if (!response.ok)
    throw new ServiceUnavailableException(
      payload?.error?.message ?? 'Stripe test checkout is unavailable.',
    );
  return payload as T;
}
