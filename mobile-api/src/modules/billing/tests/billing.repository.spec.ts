import {
  ContractStatus,
  MilestoneStatus,
  TimeEntryStatus,
} from '@prisma/client';
import { BillingRepository } from '../repositories/billing.repository';

describe('BillingRepository USD wallet invariants', () => {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ status: ContractStatus.ACTIVE }]),
    milestone: {
      updateMany: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    wallet: {
      findUniqueOrThrow: jest
        .fn()
        .mockResolvedValue({ id: 'wallet-1', balance: 100, currency: 'VND' }),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    ledgerTransaction: {
      create: jest.fn(),
      createMany: jest.fn(),
      findUnique: jest.fn().mockResolvedValue(null),
    },
    timeEntry: {
      updateMany: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
  };
  const db = {
    timeEntry: tx.timeEntry,
    $transaction: jest.fn(
      (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    ),
  };
  const repository = new BillingRepository(db as never);

  beforeEach(() => {
    jest.clearAllMocks();
    tx.$queryRaw.mockResolvedValue([{ status: ContractStatus.ACTIVE }]);
    tx.wallet.findUniqueOrThrow.mockResolvedValue({
      id: 'wallet-1',
      balance: 100,
      currency: 'VND',
    });
    tx.ledgerTransaction.findUnique.mockResolvedValue(null);
    tx.milestone.updateMany.mockResolvedValue({ count: 1 });
    tx.milestone.findUniqueOrThrow.mockResolvedValue({ id: 'milestone-1' });
    tx.milestone.count.mockResolvedValue(1);
    tx.timeEntry.updateMany.mockResolvedValue({ count: 1 });
    tx.timeEntry.findUnique.mockResolvedValue({ id: 'time-entry-1' });
    tx.timeEntry.findUniqueOrThrow.mockResolvedValue({ id: 'time-entry-1' });
  });

  it('refuses milestone funding without changing state or writing a ledger row', async () => {
    const result = await repository.fundMilestone(
      {
        id: 'milestone-1',
        contractId: 'contract-1',
        amount: 50,
      } as never,
      'client-1',
    );

    expect(result).toEqual({ ok: false, reason: 'CONFLICT' });
    expect(tx.milestone.updateMany).not.toHaveBeenCalled();
    expect(tx.wallet.updateMany).not.toHaveBeenCalled();
    expect(tx.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('refuses top-ups to legacy non-USD wallets', async () => {
    await expect(
      repository.topup('client-1', 25, 'topup-idempotency-key'),
    ).rejects.toThrow('WALLET_CURRENCY_UNSUPPORTED');

    expect(tx.wallet.update).not.toHaveBeenCalled();
    expect(tx.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('returns an existing top-up only when the key matches the same completed operation', async () => {
    tx.wallet.findUniqueOrThrow.mockResolvedValue({
      id: 'wallet-1',
      balance: 25,
      currency: 'USD',
    });
    tx.ledgerTransaction.findUnique.mockResolvedValue({
      walletId: 'wallet-1',
      type: 'TOP_UP',
      amount: 25,
      currency: 'USD',
      status: 'COMPLETED',
    });

    await expect(
      repository.topup('client-1', 25, 'topup-idempotency-key'),
    ).resolves.toMatchObject({ id: 'wallet-1', balance: 25 });
    expect(tx.wallet.update).not.toHaveBeenCalled();
    expect(tx.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('rejects reuse of a top-up key for a different amount or wallet', async () => {
    tx.wallet.findUniqueOrThrow.mockResolvedValue({
      id: 'wallet-2',
      balance: 50,
      currency: 'USD',
    });
    tx.ledgerTransaction.findUnique.mockResolvedValue({
      walletId: 'wallet-1',
      type: 'TOP_UP',
      amount: 25,
      currency: 'USD',
      status: 'COMPLETED',
    });

    await expect(
      repository.topup('another-client', 50, 'topup-idempotency-key'),
    ).rejects.toThrow('TOPUP_IDEMPOTENCY_CONFLICT');
    expect(tx.wallet.update).not.toHaveBeenCalled();
    expect(tx.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('does not transition a milestone when its refund wallet is non-USD', async () => {
    const result = await repository.refundMilestone(
      {
        id: 'milestone-1',
        contractId: 'contract-1',
        amount: 50,
      } as never,
      'client-1',
    );

    expect(result).toEqual({ ok: false, reason: 'CONFLICT' });
    expect(tx.milestone.updateMany).not.toHaveBeenCalled();
    expect(tx.wallet.update).not.toHaveBeenCalled();
    expect(tx.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('refunds only funded or submitted milestones into the rejected state', async () => {
    tx.wallet.findUniqueOrThrow.mockResolvedValue({
      id: 'wallet-1',
      balance: 100,
      currency: 'USD',
    });

    await repository.refundMilestone(
      { id: 'milestone-1', contractId: 'contract-1', amount: 50 } as never,
      'client-1',
    );

    expect(tx.milestone.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'milestone-1',
        status: { in: [MilestoneStatus.FUNDED, MilestoneStatus.SUBMITTED] },
      },
      data: { status: MilestoneStatus.REJECTED },
    });
  });

  it('releases only submitted milestones into the released state', async () => {
    tx.wallet.findUniqueOrThrow.mockResolvedValue({
      id: 'wallet-1',
      balance: 0,
      currency: 'USD',
    });

    await repository.releaseMilestone({
      id: 'milestone-1',
      contractId: 'contract-1',
      amount: 50,
      contract: {
        freelancer: { userId: 'freelancer-1' },
        jobId: 'job-1',
      },
    } as never);

    expect(tx.milestone.updateMany).toHaveBeenCalledWith({
      where: { id: 'milestone-1', status: MilestoneStatus.SUBMITTED },
      data: { status: MilestoneStatus.RELEASED },
    });
  });

  it('does not release a milestone to a non-USD freelancer wallet', async () => {
    const result = await repository.releaseMilestone({
      id: 'milestone-1',
      contractId: 'contract-1',
      amount: 50,
      contract: {
        freelancer: { userId: 'freelancer-1' },
        jobId: 'job-1',
      },
    } as never);

    expect(result).toEqual({ ok: false, reason: 'CONFLICT' });
    expect(tx.milestone.updateMany).not.toHaveBeenCalled();
    expect(tx.wallet.update).not.toHaveBeenCalled();
    expect(tx.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('does not mark time as paid or debit the client when the freelancer wallet is non-USD', async () => {
    tx.wallet.findUniqueOrThrow
      .mockResolvedValueOnce({
        id: 'client-wallet',
        balance: 100,
        currency: 'USD',
      })
      .mockResolvedValueOnce({
        id: 'freelancer-wallet',
        balance: 0,
        currency: 'VND',
      });

    const result = await repository.approveTimeEntry(
      {
        id: 'time-entry-1',
        contractId: 'contract-1',
        minutes: 60,
        contract: {
          hourlyRate: 10,
          freelancer: { userId: 'freelancer-1' },
        },
      } as never,
      'client-1',
    );

    expect(result).toEqual({ ok: false, reason: 'CONFLICT' });
    expect(tx.timeEntry.updateMany).not.toHaveBeenCalled();
    expect(tx.wallet.updateMany).not.toHaveBeenCalled();
    expect(tx.ledgerTransaction.createMany).not.toHaveBeenCalled();
  });

  it('pays only submitted time entries', async () => {
    tx.wallet.findUniqueOrThrow
      .mockResolvedValueOnce({
        id: 'client-wallet',
        balance: 100,
        currency: 'USD',
      })
      .mockResolvedValueOnce({
        id: 'freelancer-wallet',
        balance: 0,
        currency: 'USD',
      });
    tx.wallet.updateMany.mockResolvedValue({ count: 1 });
    tx.wallet.update.mockResolvedValue({});

    await repository.approveTimeEntry(
      {
        id: 'time-entry-1',
        contractId: 'contract-1',
        minutes: 60,
        contract: {
          hourlyRate: 10,
          freelancer: { userId: 'freelancer-1' },
        },
      } as never,
      'client-1',
    );

    expect(tx.timeEntry.updateMany).toHaveBeenCalledWith({
      where: { id: 'time-entry-1', status: TimeEntryStatus.SUBMITTED },
      data: { status: TimeEntryStatus.PAID },
    });
  });

  it('rejects only submitted time entries', async () => {
    await repository.rejectTimeEntry('time-entry-1');

    expect(tx.timeEntry.updateMany).toHaveBeenCalledWith({
      where: { id: 'time-entry-1', status: TimeEntryStatus.SUBMITTED },
      data: { status: TimeEntryStatus.REJECTED },
    });
  });
});
