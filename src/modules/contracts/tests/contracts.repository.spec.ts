import {
  ContractStatus,
  JobStatus,
  MilestoneStatus,
  TimeEntryStatus,
} from '@prisma/client';
import { ContractsRepository } from '../repositories/contracts.repository';

describe('ContractsRepository cancellation currency guard', () => {
  const milestoneUpdateMany = jest.fn();
  const milestoneFindUnique = jest.fn();
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    contractCancellationRequest: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    contract: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUniqueOrThrow: jest.fn().mockResolvedValue({
        client: { userId: 'client-1' },
        job: { id: 'job-1' },
      }),
    },
    milestone: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'milestone-1', title: 'Work', amount: 50 }]),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    wallet: {
      findUniqueOrThrow: jest
        .fn()
        .mockResolvedValue({ id: 'wallet-1', currency: 'VND' }),
      update: jest.fn(),
    },
    ledgerTransaction: { createMany: jest.fn() },
    timeEntry: { updateMany: jest.fn(), count: jest.fn() },
    job: { update: jest.fn() },
    proposal: { updateMany: jest.fn() },
  };
  const db = {
    milestone: {
      updateMany: milestoneUpdateMany,
      findUnique: milestoneFindUnique,
    },
    $transaction: jest.fn(
      (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    ),
  };
  const repository = new ContractsRepository(db as never);

  beforeEach(() => {
    jest.clearAllMocks();
    tx.$queryRaw.mockResolvedValue([{ status: ContractStatus.ACTIVE }]);
    tx.contractCancellationRequest.findFirst.mockResolvedValue(null);
    tx.contractCancellationRequest.create.mockResolvedValue({ id: 'cancel-1' });
    tx.contractCancellationRequest.count.mockResolvedValue(0);
    tx.contractCancellationRequest.findUnique.mockResolvedValue({
      id: 'cancel-1',
      contractId: 'contract-1',
      status: 'PENDING',
      contract: { currency: 'USD', jobId: 'job-1' },
    });
    tx.contractCancellationRequest.updateMany.mockResolvedValue({ count: 1 });
    tx.contract.updateMany.mockResolvedValue({ count: 1 });
    tx.contract.findUniqueOrThrow.mockResolvedValue({
      client: { userId: 'client-1' },
      job: { id: 'job-1' },
    });
    tx.milestone.findMany.mockResolvedValue([
      { id: 'milestone-1', title: 'Work', amount: 50 },
    ]);
    tx.wallet.findUniqueOrThrow.mockResolvedValue({
      id: 'wallet-1',
      currency: 'VND',
    });
    milestoneUpdateMany.mockResolvedValue({ count: 1 });
    milestoneFindUnique.mockResolvedValue({ id: 'milestone-1' });
    tx.milestone.count.mockResolvedValue(0);
    tx.timeEntry.count.mockResolvedValue(0);
    tx.contract.updateMany.mockResolvedValue({ count: 1 });
  });

  it('aborts before changing escrow or wallet when the refund wallet is non-USD', async () => {
    await expect(
      repository.respondCancellation('cancel-1', 'freelancer-1', true),
    ).rejects.toThrow('WALLET_CURRENCY_UNSUPPORTED');

    expect(tx.milestone.updateMany).not.toHaveBeenCalled();
    expect(tx.wallet.update).not.toHaveBeenCalled();
    expect(tx.ledgerTransaction.createMany).not.toHaveBeenCalled();
  });

  it('submits only funded milestones while their contract is active', async () => {
    await repository.submitMilestone('milestone-1');

    expect(milestoneUpdateMany).toHaveBeenCalledWith({
      where: {
        id: 'milestone-1',
        status: MilestoneStatus.FUNDED,
        contract: { status: ContractStatus.ACTIVE },
      },
      data: { status: MilestoneStatus.SUBMITTED },
    });
    expect(milestoneFindUnique).toHaveBeenCalledWith({
      where: { id: 'milestone-1' },
    });
  });

  it('does not return a milestone when the funded-state compare-and-swap loses', async () => {
    milestoneUpdateMany.mockResolvedValue({ count: 0 });

    await expect(repository.submitMilestone('milestone-1')).resolves.toBeNull();
    expect(milestoneFindUnique).not.toHaveBeenCalled();
  });

  it('blocks completion while submitted time entries remain', async () => {
    tx.timeEntry.count.mockResolvedValue(1);

    await expect(
      repository.completeContract('contract-1', 'job-1'),
    ).rejects.toThrow('CONTRACT_HAS_OUTSTANDING');
    expect(tx.timeEntry.count).toHaveBeenCalledWith({
      where: { contractId: 'contract-1', status: TimeEntryStatus.SUBMITTED },
    });
    expect(tx.contract.updateMany).not.toHaveBeenCalled();
    expect(tx.job.update).not.toHaveBeenCalled();
  });

  it('blocks completion while a cancellation request is awaiting a response', async () => {
    tx.contractCancellationRequest.count.mockResolvedValue(1);

    await expect(
      repository.completeContract('contract-1', 'job-1'),
    ).rejects.toThrow('CONTRACT_CANCELLATION_PENDING');
    expect(tx.contract.updateMany).not.toHaveBeenCalled();
    expect(tx.job.update).not.toHaveBeenCalled();
  });

  it('creates only one pending cancellation request for an active contract', async () => {
    await expect(
      repository.requestCancellation('contract-1', 'client-1', 'Scope changed.'),
    ).resolves.toEqual({ id: 'cancel-1' });

    expect(tx.contractCancellationRequest.findFirst).toHaveBeenCalledWith({
      where: { contractId: 'contract-1', status: 'PENDING' },
      select: { id: true },
    });
    expect(tx.contractCancellationRequest.create).toHaveBeenCalledWith({
      data: {
        contractId: 'contract-1',
        requesterUserId: 'client-1',
        reason: 'Scope changed.',
      },
    });
  });

  it('does not create another cancellation request while one is pending', async () => {
    tx.contractCancellationRequest.findFirst.mockResolvedValue({ id: 'cancel-existing' });

    await expect(
      repository.requestCancellation('contract-1', 'freelancer-1', 'Schedule changed.'),
    ).resolves.toBeNull();
    expect(tx.contractCancellationRequest.create).not.toHaveBeenCalled();
  });

  it('does not create a cancellation request after the contract is closed', async () => {
    tx.$queryRaw.mockResolvedValue([{ status: ContractStatus.COMPLETED }]);

    await expect(
      repository.requestCancellation('contract-1', 'client-1', 'Done.'),
    ).resolves.toBeNull();
    expect(tx.contractCancellationRequest.findFirst).not.toHaveBeenCalled();
    expect(tx.contractCancellationRequest.create).not.toHaveBeenCalled();
  });

  it('completes the job only after the active contract compare-and-swap succeeds', async () => {
    await expect(
      repository.completeContract('contract-1', 'job-1'),
    ).resolves.toBe(true);

    expect(tx.milestone.count).toHaveBeenCalledWith({
      where: {
        contractId: 'contract-1',
        status: { notIn: [MilestoneStatus.RELEASED, MilestoneStatus.REJECTED] },
      },
    });
    expect(tx.contract.updateMany).toHaveBeenCalledWith({
      where: { id: 'contract-1', status: ContractStatus.ACTIVE },
      data: { status: ContractStatus.COMPLETED },
    });
    expect(tx.job.update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: { status: JobStatus.COMPLETED, closedAt: expect.any(Date) },
    });
  });

  it('does not complete the job if another request already completed the contract', async () => {
    tx.contract.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      repository.completeContract('contract-1', 'job-1'),
    ).resolves.toBe(false);
    expect(tx.job.update).not.toHaveBeenCalled();
  });
});
