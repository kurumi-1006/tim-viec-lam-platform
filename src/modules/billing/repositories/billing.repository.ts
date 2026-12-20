import { Injectable } from '@nestjs/common';
import {
  ContractStatus,
  JobStatus,
  LedgerType,
  MilestoneStatus,
  TimeEntryStatus,
} from '@prisma/client';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { hourlyCharge, roundMoney } from '../money';

class BillingAbort extends Error {
  constructor(readonly reason: 'CONFLICT' | 'INSUFFICIENT_FUNDS') {
    super(reason);
  }
}

export type BillingResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: 'CONFLICT' | 'INSUFFICIENT_FUNDS' };

@Injectable()
export class BillingRepository {
  constructor(private readonly db: PrismaService) {}

  findMilestone(id: string) {
    return this.db.milestone.findUnique({
      where: { id },
      include: {
        contract: { include: { client: true, freelancer: true, job: true } },
      },
    });
  }

  async fundMilestone(
    milestone: NonNullable<
      Awaited<ReturnType<BillingRepository['findMilestone']>>
    >,
    userId: string,
  ): Promise<BillingResult<unknown>> {
    try {
      return await this.db.$transaction(async (tx) => {
        if (!(await lockActiveContract(tx, milestone.contractId)))
          return { ok: false, reason: 'CONFLICT' } as const;
        const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId } });
        if (wallet.currency.toUpperCase() !== 'USD')
          return { ok: false, reason: 'CONFLICT' } as const;
        const amount = Number(milestone.amount);
        if (Number(wallet.balance) < amount)
          return { ok: false, reason: 'INSUFFICIENT_FUNDS' } as const;
        const claimed = await tx.milestone.updateMany({
          where: { id: milestone.id, status: MilestoneStatus.PENDING },
          data: { status: MilestoneStatus.FUNDED },
        });
        if (!claimed.count) return { ok: false, reason: 'CONFLICT' } as const;
        const debit = await tx.wallet.updateMany({
          where: { id: wallet.id, balance: { gte: amount } },
          data: { balance: { decrement: amount } },
        });
        if (!debit.count) throw new BillingAbort('INSUFFICIENT_FUNDS');
        await tx.ledgerTransaction.create({
          data: {
            walletId: wallet.id,
            type: LedgerType.ESCROW_FUND,
            amount: -amount,
            description: `Escrow funding for milestone ${milestone.title}`,
            referenceType: 'MILESTONE',
            referenceId: milestone.id,
          },
        });
        return {
          ok: true,
          value: await tx.milestone.findUniqueOrThrow({
            where: { id: milestone.id },
          }),
        };
      });
    } catch (error) {
      if (error instanceof BillingAbort)
        return { ok: false, reason: error.reason };
      throw error;
    }
  }

  async refundMilestone(
    milestone: NonNullable<
      Awaited<ReturnType<BillingRepository['findMilestone']>>
    >,
    userId: string,
  ): Promise<BillingResult<unknown>> {
    return this.db.$transaction(async (tx) => {
      if (!(await lockActiveContract(tx, milestone.contractId)))
        return { ok: false, reason: 'CONFLICT' } as const;
      const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId } });
      if (wallet.currency.toUpperCase() !== 'USD')
        return { ok: false, reason: 'CONFLICT' } as const;
      const claimed = await tx.milestone.updateMany({
        where: {
          id: milestone.id,
          status: { in: [MilestoneStatus.FUNDED, MilestoneStatus.SUBMITTED] },
        },
        data: { status: MilestoneStatus.REJECTED },
      });
      if (!claimed.count) return { ok: false, reason: 'CONFLICT' };
      const amount = Number(milestone.amount);
      await tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: { increment: amount } },
      });
      await tx.ledgerTransaction.create({
        data: {
          walletId: wallet.id,
          type: LedgerType.REFUND,
          amount,
          description: `Refund for milestone ${milestone.title}`,
          referenceType: 'MILESTONE',
          referenceId: milestone.id,
        },
      });
      return {
        ok: true,
        value: await tx.milestone.findUniqueOrThrow({
          where: { id: milestone.id },
        }),
      };
    });
  }

  async releaseMilestone(
    milestone: NonNullable<
      Awaited<ReturnType<BillingRepository['findMilestone']>>
    >,
  ): Promise<BillingResult<unknown>> {
    return this.db.$transaction(async (tx) => {
      if (!(await lockActiveContract(tx, milestone.contractId)))
        return { ok: false, reason: 'CONFLICT' } as const;
      const wallet = await tx.wallet.findUniqueOrThrow({
        where: { userId: milestone.contract.freelancer.userId },
      });
      if (wallet.currency.toUpperCase() !== 'USD')
        return { ok: false, reason: 'CONFLICT' } as const;
      const claimed = await tx.milestone.updateMany({
        where: { id: milestone.id, status: MilestoneStatus.SUBMITTED },
        data: { status: MilestoneStatus.RELEASED },
      });
      if (!claimed.count) return { ok: false, reason: 'CONFLICT' };
      const amount = Number(milestone.amount);
      await tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: { increment: amount } },
      });
      await tx.ledgerTransaction.create({
        data: {
          walletId: wallet.id,
          type: LedgerType.ESCROW_RELEASE,
          amount,
          description: `Milestone payment ${milestone.title}`,
          referenceType: 'MILESTONE',
          referenceId: milestone.id,
        },
      });
      const result = await tx.milestone.findUniqueOrThrow({
        where: { id: milestone.id },
      });
      const open = await tx.milestone.count({
        where: {
          contractId: milestone.contractId,
          status: {
            notIn: [MilestoneStatus.RELEASED, MilestoneStatus.REJECTED],
          },
        },
      });
      if (!open) {
        await tx.contract.update({
          where: { id: milestone.contractId },
          data: { status: ContractStatus.COMPLETED },
        });
        await tx.job.update({
          where: { id: milestone.contract.jobId },
          data: { status: JobStatus.COMPLETED, closedAt: new Date() },
        });
      }
      return { ok: true, value: result };
    });
  }

  findTimeEntry(id: string) {
    return this.db.timeEntry.findUnique({
      where: { id },
      include: {
        contract: { include: { client: true, freelancer: true, job: true } },
      },
    });
  }

  async approveTimeEntry(
    entry: NonNullable<Awaited<ReturnType<BillingRepository['findTimeEntry']>>>,
    userId: string,
  ): Promise<BillingResult<unknown>> {
    const amount = hourlyCharge(
      Number(entry.contract.hourlyRate),
      entry.minutes,
    );
    try {
      return await this.db.$transaction(async (tx) => {
        if (!(await lockActiveContract(tx, entry.contractId)))
          return { ok: false, reason: 'CONFLICT' } as const;
        const clientWallet = await tx.wallet.findUniqueOrThrow({
          where: { userId },
        });
        if (clientWallet.currency.toUpperCase() !== 'USD')
          return { ok: false, reason: 'CONFLICT' } as const;
        if (Number(clientWallet.balance) < amount)
          return { ok: false, reason: 'INSUFFICIENT_FUNDS' } as const;
        const freelancerWallet = await tx.wallet.findUniqueOrThrow({
          where: { userId: entry.contract.freelancer.userId },
        });
        if (freelancerWallet.currency.toUpperCase() !== 'USD')
          return { ok: false, reason: 'CONFLICT' } as const;
        const claimed = await tx.timeEntry.updateMany({
          where: { id: entry.id, status: TimeEntryStatus.SUBMITTED },
          data: { status: TimeEntryStatus.PAID },
        });
        if (!claimed.count) return { ok: false, reason: 'CONFLICT' } as const;
        const debit = await tx.wallet.updateMany({
          where: { id: clientWallet.id, balance: { gte: amount } },
          data: { balance: { decrement: amount } },
        });
        if (!debit.count) throw new BillingAbort('INSUFFICIENT_FUNDS');
        await tx.wallet.update({
          where: { id: freelancerWallet.id },
          data: { balance: { increment: amount } },
        });
        await tx.ledgerTransaction.createMany({
          data: [
            {
              walletId: clientWallet.id,
              type: LedgerType.ESCROW_FUND,
              amount: -amount,
              description: `Payment for ${entry.minutes} minutes`,
              referenceType: 'TIME_ENTRY',
              referenceId: entry.id,
            },
            {
              walletId: freelancerWallet.id,
              type: LedgerType.ESCROW_RELEASE,
              amount,
              description: 'Time entry earnings',
              referenceType: 'TIME_ENTRY',
              referenceId: entry.id,
            },
          ],
        });
        return {
          ok: true,
          value: await tx.timeEntry.findUniqueOrThrow({
            where: { id: entry.id },
          }),
        };
      });
    } catch (error) {
      if (error instanceof BillingAbort)
        return { ok: false, reason: error.reason };
      throw error;
    }
  }

  async rejectTimeEntry(entryId: string) {
    const updated = await this.db.timeEntry.updateMany({
      where: { id: entryId, status: TimeEntryStatus.SUBMITTED },
      data: { status: TimeEntryStatus.REJECTED },
    });
    if (!updated.count) return null;
    return this.db.timeEntry.findUnique({ where: { id: entryId } });
  }

  async topup(userId: string, rawAmount: number, idempotencyKey: string) {
    const amount = roundMoney(rawAmount);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${idempotencyKey}, 0))`;
      const existing = await tx.ledgerTransaction.findUnique({
        where: { idempotencyKey },
      });
      const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId } });
      if (wallet.currency.toUpperCase() !== 'USD')
        throw new Error('WALLET_CURRENCY_UNSUPPORTED');
      if (existing) {
        if (
          existing.walletId !== wallet.id ||
          existing.type !== LedgerType.TOP_UP ||
          Number(existing.amount) !== amount ||
          existing.currency.toUpperCase() !== 'USD' ||
          existing.status !== 'COMPLETED'
        )
          throw new Error('TOPUP_IDEMPOTENCY_CONFLICT');
        return wallet;
      }
      const updated = await tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: { increment: amount } },
      });
      await tx.ledgerTransaction.create({
        data: {
          walletId: wallet.id,
          type: LedgerType.TOP_UP,
          amount,
          currency: 'USD',
          description: 'Demo wallet top-up',
          idempotencyKey,
        },
      });
      return updated;
    });
  }

  wallet(userId: string) {
    return this.db.wallet.findUnique({
      where: { userId },
      include: { entries: { orderBy: { createdAt: 'desc' }, take: 50 } },
    });
  }
}

async function lockActiveContract(
  tx: Prisma.TransactionClient,
  contractId: string,
) {
  const rows = await tx.$queryRaw<Array<{ status: ContractStatus }>>`
    SELECT "status" FROM "Contract" WHERE "id" = ${contractId}::uuid FOR UPDATE
  `;
  return rows[0]?.status === ContractStatus.ACTIVE;
}
