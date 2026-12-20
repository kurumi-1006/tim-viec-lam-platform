import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ContractStatus, MilestoneStatus } from '@prisma/client';
import { BillingService } from '../services/billing.service';

describe('BillingService milestone transitions', () => {
  const milestone = {
    id: 'milestone-1',
    contractId: 'contract-1',
    title: 'API foundation',
    amount: 100,
    status: MilestoneStatus.PENDING,
    contract: {
      currency: 'USD',
      status: ContractStatus.ACTIVE,
      job: { title: 'Demo API' },
      client: { userId: 'client-1' },
      freelancer: { userId: 'freelancer-1' },
    },
  };
  const repository = {
    findMilestone: jest.fn(),
    fundMilestone: jest.fn(),
    refundMilestone: jest.fn(),
    releaseMilestone: jest.fn(),
    topup: jest.fn(),
  };
  const config = { get: jest.fn(() => 'false') };
  const notifications = { notify: jest.fn().mockResolvedValue({}) };
  const service = new BillingService(
    repository as never,
    config as unknown as ConfigService,
    notifications as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    repository.findMilestone.mockResolvedValue(milestone);
    repository.fundMilestone.mockResolvedValue({
      ok: true,
      value: { id: milestone.id },
    });
    repository.refundMilestone.mockResolvedValue({
      ok: true,
      value: { id: milestone.id },
    });
    repository.releaseMilestone.mockResolvedValue({
      ok: true,
      value: { id: milestone.id },
    });
    config.get.mockReturnValue('false');
  });

  it('checks client ownership before starting a wallet transaction', async () => {
    await expect(
      service.fundMilestone('outsider', milestone.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.fundMilestone).not.toHaveBeenCalled();
  });

  it('rejects legacy non-USD escrow before starting a wallet transaction', async () => {
    repository.findMilestone.mockResolvedValue({
      ...milestone,
      contract: { ...milestone.contract, currency: 'VND' },
    });
    await expect(
      service.fundMilestone('client-1', milestone.id),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repository.fundMilestone).not.toHaveBeenCalled();
  });

  it('rejects insufficient funds without sending a success notification', async () => {
    repository.fundMilestone.mockResolvedValue({
      ok: false,
      reason: 'INSUFFICIENT_FUNDS',
    });
    await expect(
      service.fundMilestone('client-1', milestone.id),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('rejects a repeated state transition atomically', async () => {
    repository.fundMilestone.mockResolvedValue({
      ok: false,
      reason: 'CONFLICT',
    });
    await expect(
      service.fundMilestone('client-1', milestone.id),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('does not allow refunding an unfunded milestone', async () => {
    await expect(
      service.refundMilestone('client-1', milestone.id),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repository.refundMilestone).not.toHaveBeenCalled();
  });

  it('keeps demo top-up disabled unless explicitly enabled', async () => {
    await expect(
      service.topup('client-1', 100, 'topup-once'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('returns a conflict when a top-up key is reused for a different operation', async () => {
    config.get.mockReturnValue('true');
    repository.topup.mockRejectedValue(new Error('TOPUP_IDEMPOTENCY_CONFLICT'));

    await expect(
      service.topup('client-1', 100, 'topup-once'),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
