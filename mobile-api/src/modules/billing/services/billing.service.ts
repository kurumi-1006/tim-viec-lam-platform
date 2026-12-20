import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ContractStatus,
  MilestoneStatus,
  TimeEntryStatus,
} from '@prisma/client';
import { NotificationService } from '../../notifications/services/notifications.service';
import { BillingRepository } from '../repositories/billing.repository';

@Injectable()
export class BillingService {
  constructor(
    private readonly billing: BillingRepository,
    private readonly config: ConfigService,
    private readonly notifications: NotificationService,
  ) {}

  async fundMilestone(userId: string, milestoneId: string) {
    const item = await this.getMilestone(milestoneId);
    if (item.contract.client.userId !== userId) throw new ForbiddenException();
    this.assertUsdContract(item.contract.currency);
    if (
      item.contract.status !== ContractStatus.ACTIVE ||
      item.status !== MilestoneStatus.PENDING
    ) {
      throw new ConflictException('This milestone cannot be funded.');
    }
    const result = await this.billing.fundMilestone(item, userId);
    if (!result.ok) this.throwBillingError(result.reason);
    await this.notifications.notify(
      item.contract.freelancer.userId,
      'MILESTONE_FUNDED',
      'Milestone funded',
      `A milestone for ${item.contract.job.title} has been funded.`,
      { contractId: item.contractId, milestoneId },
    );
    return result.value;
  }

  async refundMilestone(userId: string, milestoneId: string) {
    const item = await this.getMilestone(milestoneId);
    if (item.contract.client.userId !== userId) throw new ForbiddenException();
    this.assertUsdContract(item.contract.currency);
    if (item.contract.status !== ContractStatus.ACTIVE)
      throw new ConflictException(
        'Only active contracts can refund milestones.',
      );
    if (
      item.status !== MilestoneStatus.FUNDED &&
      item.status !== MilestoneStatus.SUBMITTED
    ) {
      throw new ConflictException('This milestone has no refundable escrow.');
    }
    const result = await this.billing.refundMilestone(item, userId);
    if (!result.ok) this.throwBillingError(result.reason);
    await this.notifications.notify(
      item.contract.freelancer.userId,
      'MILESTONE_REFUNDED',
      'Milestone refunded',
      `Escrow for a milestone on ${item.contract.job.title} was returned to the client wallet.`,
      { contractId: item.contractId, milestoneId },
    );
    return result.value;
  }

  async releaseMilestone(userId: string, milestoneId: string) {
    const item = await this.getMilestone(milestoneId);
    if (item.contract.client.userId !== userId) throw new ForbiddenException();
    this.assertUsdContract(item.contract.currency);
    if (item.contract.status !== ContractStatus.ACTIVE)
      throw new ConflictException(
        'Only active contracts can release milestones.',
      );
    if (item.status !== MilestoneStatus.SUBMITTED)
      throw new ConflictException('Only submitted milestones can be released.');
    const result = await this.billing.releaseMilestone(item);
    if (!result.ok) this.throwBillingError(result.reason);
    await this.notifications.notify(
      item.contract.freelancer.userId,
      'MILESTONE_RELEASED',
      'Milestone payment released',
      `A milestone payment for ${item.contract.job.title} was released.`,
      { contractId: item.contractId, milestoneId },
    );
    return result.value;
  }

  async approveTimeEntry(userId: string, entryId: string) {
    const item = await this.getTimeEntry(entryId);
    if (item.contract.client.userId !== userId) throw new ForbiddenException();
    this.assertUsdContract(item.contract.currency);
    if (
      item.contract.status !== ContractStatus.ACTIVE ||
      item.status !== TimeEntryStatus.SUBMITTED
    ) {
      throw new ConflictException('This time entry cannot be approved.');
    }
    const result = await this.billing.approveTimeEntry(item, userId);
    if (!result.ok) this.throwBillingError(result.reason);
    await this.notifications.notify(
      item.contract.freelancer.userId,
      'TIME_ENTRY_PAID',
      'Time entry approved',
      `Your ${item.minutes}-minute time entry for ${item.contract.job.title} was paid.`,
      { contractId: item.contractId, timeEntryId: entryId },
    );
    return result.value;
  }

  async rejectTimeEntry(userId: string, entryId: string) {
    const item = await this.getTimeEntry(entryId);
    if (item.contract.client.userId !== userId) throw new ForbiddenException();
    if (item.status !== TimeEntryStatus.SUBMITTED)
      throw new ConflictException(
        'This time entry has already been processed.',
      );
    const updated = await this.billing.rejectTimeEntry(entryId);
    if (!updated)
      throw new ConflictException(
        'This time entry has already been processed.',
      );
    await this.notifications.notify(
      item.contract.freelancer.userId,
      'TIME_ENTRY_REJECTED',
      'Time entry rejected',
      `A time entry for ${item.contract.job.title} was rejected.`,
      { contractId: item.contractId, timeEntryId: entryId },
    );
    return updated;
  }

  async topup(userId: string, amount: number, idempotencyKey?: string) {
    if (this.config.get<string>('DEMO_TOP_UP_ENABLED', 'false') !== 'true') {
      throw new ServiceUnavailableException(
        'Demo wallet top-ups are disabled.',
      );
    }
    if (!idempotencyKey || idempotencyKey.length > 100) {
      throw new BadRequestException(
        'A valid Idempotency-Key header is required.',
      );
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10000) {
      throw new BadRequestException(
        'Top-up amount must be greater than zero and at most USD 10,000.',
      );
    }
    try {
      return await this.billing.topup(userId, amount, idempotencyKey);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === 'WALLET_CURRENCY_UNSUPPORTED'
      ) {
        throw new ConflictException('Only USD wallets can receive top-ups.');
      }
      if (
        error instanceof Error &&
        error.message === 'TOPUP_IDEMPOTENCY_CONFLICT'
      ) {
        throw new ConflictException(
          'Idempotency-Key was already used for a different wallet top-up.',
        );
      }
      throw error;
    }
  }

  async wallet(userId: string) {
    const wallet = await this.billing.wallet(userId);
    if (!wallet) throw new NotFoundException();
    return wallet;
  }

  private async getMilestone(id: string) {
    const milestone = await this.billing.findMilestone(id);
    if (!milestone) throw new NotFoundException();
    return milestone;
  }

  private async getTimeEntry(id: string) {
    const item = await this.billing.findTimeEntry(id);
    if (!item) throw new NotFoundException();
    return item;
  }

  private throwBillingError(reason: 'CONFLICT' | 'INSUFFICIENT_FUNDS'): never {
    if (reason === 'INSUFFICIENT_FUNDS')
      throw new BadRequestException('The wallet balance is insufficient.');
    throw new ConflictException(
      'This payment item has already been processed.',
    );
  }

  private assertUsdContract(currency: string) {
    if (currency.toUpperCase() !== 'USD')
      throw new ConflictException(
        'Escrow actions require a USD contract. This legacy contract needs manual review.',
      );
  }
}
