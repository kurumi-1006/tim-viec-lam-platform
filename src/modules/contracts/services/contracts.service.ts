import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ContractStatus, ContractType, MilestoneStatus } from '@prisma/client';
import { NotificationService } from '../../notifications/services/notifications.service';
import { ContractsRepository } from '../repositories/contracts.repository';
import { roundMoney } from '../../billing/money';
import type {
  CancellationDto,
  CreateMilestoneDto,
  TimeEntryDto,
} from '../dto/contracts.dto';

@Injectable()
export class ContractService {
  constructor(
    private readonly contracts: ContractsRepository,
    private readonly notifications: NotificationService,
  ) {}

  list(userId: string, page = 1, limit = 20) {
    return this.contracts.listForUser(userId, page, Math.min(limit, 100));
  }

  async createMilestone(
    userId: string,
    contractId: string,
    dto: CreateMilestoneDto,
  ) {
    const contract = await this.getContract(contractId);
    if (contract.client.userId !== userId) throw new ForbiddenException();
    this.assertUsdContract(contract.currency);
    if (
      contract.type !== ContractType.FIXED ||
      contract.status !== ContractStatus.ACTIVE
    ) {
      throw new BadRequestException(
        'Only active fixed-price contracts support milestones.',
      );
    }
    const fixedAmount = Number(contract.fixedAmount ?? 0);
    let milestone;
    try {
      milestone = await this.contracts.createMilestone({
        contractId,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? '',
        amount: roundMoney(dto.amount),
        dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined,
        maximum: fixedAmount,
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'CONTRACT_NOT_ACTIVE') {
        throw new ConflictException('The contract is no longer active.');
      }
      throw error;
    }
    if (!milestone)
      throw new BadRequestException(
        'Milestone total exceeds the contract amount.',
      );
    return milestone;
  }

  async submitMilestone(userId: string, milestoneId: string) {
    const item = await this.contracts.findMilestoneForSubmit(milestoneId);
    if (!item) throw new NotFoundException();
    if (item.contract.freelancer.userId !== userId)
      throw new ForbiddenException();
    if (item.contract.status !== ContractStatus.ACTIVE)
      throw new ConflictException('The contract is no longer active.');
    if (item.status !== MilestoneStatus.FUNDED) {
      throw new BadRequestException(
        'Fund the milestone before submitting it for review.',
      );
    }
    const result = await this.contracts.submitMilestone(milestoneId);
    if (!result)
      throw new ConflictException('The milestone has already been processed.');
    await this.notifications.notify(
      item.contract.client.userId,
      'MILESTONE_SUBMITTED',
      'Milestone submitted',
      `A milestone was submitted for ${item.contract.job.title}.`,
      { contractId: item.contractId, milestoneId },
    );
    return result;
  }

  async submitTimeEntry(userId: string, contractId: string, dto: TimeEntryDto) {
    const contract = await this.getContract(contractId);
    if (contract.freelancer.userId !== userId) throw new ForbiddenException();
    if (
      contract.type !== ContractType.HOURLY ||
      contract.status !== ContractStatus.ACTIVE
    ) {
      throw new BadRequestException(
        'This contract does not accept time entries.',
      );
    }
    this.assertUsdContract(contract.currency);
    const startedAt = new Date(dto.startedAt);
    const endedAt = new Date(startedAt.getTime() + dto.minutes * 60_000);
    try {
      const entry = await this.contracts.createTimeEntry({
        contractId,
        description: dto.description.trim(),
        minutes: dto.minutes,
        startedAt,
        endedAt,
      });
      if (!entry) {
        throw new ConflictException('The contract is no longer active.');
      }
      await this.notifications.notify(
        contract.client.userId,
        'TIME_ENTRY_SUBMITTED',
        'Timesheet submitted',
        `A ${dto.minutes}-minute time entry was submitted for ${contract.job.title}.`,
        { contractId, timeEntryId: entry.id },
      );
      return entry;
    } catch (error) {
      const candidate = error as { code?: string; meta?: { code?: string } };
      if (candidate.code === 'P2004' || candidate.meta?.code === '23P01') {
        throw new ConflictException(
          'This time entry overlaps an existing entry.',
        );
      }
      throw error;
    }
  }

  async complete(userId: string, contractId: string) {
    const contract = await this.getContract(contractId);
    if (contract.client.userId !== userId) throw new ForbiddenException();
    if (contract.status !== ContractStatus.ACTIVE)
      throw new ConflictException('The contract is not active.');
    const outstanding = await this.contracts.countOutstanding(contractId);
    if (contract.type === ContractType.FIXED && outstanding.milestones) {
      throw new BadRequestException(
        'Release or refund every milestone before completing the contract.',
      );
    }
    if (contract.type === ContractType.HOURLY && outstanding.timeEntries) {
      throw new BadRequestException(
        'Review every submitted time entry before completing the contract.',
      );
    }
    let completed: boolean;
    try {
      completed = await this.contracts.completeContract(
        contractId,
        contract.jobId,
      );
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === 'CONTRACT_CANCELLATION_PENDING'
      ) {
        throw new ConflictException(
          'Resolve the pending cancellation request before completing the contract.',
        );
      }
      if (
        error instanceof Error &&
        error.message === 'CONTRACT_HAS_OUTSTANDING'
      ) {
        throw new BadRequestException(
          'Review every milestone and submitted time entry before completing the contract.',
        );
      }
      throw error;
    }
    if (!completed)
      throw new ConflictException('The contract has already been completed.');
    await Promise.all([
      this.notifications.notify(
        contract.client.userId,
        'CONTRACT_COMPLETED',
        'Contract completed',
        `The contract for ${contract.job.title} is complete.`,
        { contractId },
      ),
      this.notifications.notify(
        contract.freelancer.userId,
        'CONTRACT_COMPLETED',
        'Contract completed',
        `The contract for ${contract.job.title} is complete.`,
        { contractId },
      ),
    ]);
    return this.contracts.findContract(contractId);
  }

  async requestCancellation(
    userId: string,
    contractId: string,
    dto: CancellationDto,
  ) {
    const contract = await this.getContract(contractId);
    if (![contract.client.userId, contract.freelancer.userId].includes(userId))
      throw new ForbiddenException();
    if (contract.status !== ContractStatus.ACTIVE)
      throw new ConflictException('Only active contracts can be cancelled.');
    try {
      const request = await this.contracts.requestCancellation(
        contractId,
        userId,
        dto.reason.trim(),
      );
      if (!request)
        throw new ConflictException(
          'The contract is no longer active or already has a pending cancellation request.',
        );
      const recipientId =
        contract.client.userId === userId
          ? contract.freelancer.userId
          : contract.client.userId;
      await this.notifications.notify(
        recipientId,
        'CONTRACT_CANCELLATION_REQUESTED',
        'Cancellation requested',
        `A cancellation was requested for ${contract.job.title}.`,
        { contractId, requestId: request.id },
      );
      return request;
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002')
        throw new ConflictException(
          'A cancellation request is already pending.',
        );
      throw error;
    }
  }

  async respondCancellation(
    userId: string,
    requestId: string,
    accept: boolean,
  ) {
    const request = await this.contracts.findCancellationRequest(requestId);
    if (!request) throw new NotFoundException();
    const contract = request.contract;
    const participants = [contract.client.userId, contract.freelancer.userId];
    if (!participants.includes(userId) || request.requesterUserId === userId)
      throw new ForbiddenException();
    if (request.status !== 'PENDING')
      throw new ConflictException(
        'This cancellation request has already been answered.',
      );
    if (accept) this.assertUsdContract(contract.currency);
    let result: Awaited<ReturnType<ContractsRepository['respondCancellation']>>;
    try {
      result = await this.contracts.respondCancellation(
        requestId,
        userId,
        accept,
      );
    } catch (error) {
      if (
        error instanceof Error &&
        [
          'CONTRACT_CURRENCY_UNSUPPORTED',
          'WALLET_CURRENCY_UNSUPPORTED',
        ].includes(error.message)
      ) {
        throw new ConflictException(
          'This legacy contract or wallet needs manual review before escrow can be refunded.',
        );
      }
      throw error;
    }
    if (!result)
      throw new ConflictException(
        'This cancellation request has already been answered.',
      );
    const recipientId = request.requesterUserId;
    await this.notifications.notify(
      recipientId,
      result.cancelled
        ? 'CONTRACT_CANCELLED'
        : 'CONTRACT_CANCELLATION_REJECTED',
      result.cancelled ? 'Contract cancelled' : 'Cancellation declined',
      result.cancelled
        ? `The contract was cancelled. USD ${(result.refundedAmount ?? 0).toFixed(2)} in unused escrow was refunded.`
        : `The cancellation request was declined.`,
      { contractId: contract.id, requestId },
    );
    return result;
  }

  private async getContract(id: string) {
    const contract = await this.contracts.findContract(id);
    if (!contract) throw new NotFoundException();
    return contract;
  }

  private assertUsdContract(currency: string) {
    if (currency.toUpperCase() !== 'USD')
      throw new ConflictException(
        'Escrow actions require a USD contract. This legacy contract needs manual review.',
      );
  }
}
