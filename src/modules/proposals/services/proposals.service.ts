import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { JobCategory, JobStatus, ProposalStatus } from '@prisma/client';
import { NotificationService } from '../../notifications/services/notifications.service';
import { ProposalsRepository } from '../repositories/proposals.repository';
import type { CounterOfferDto, CreateProposalDto } from '../dto/proposals.dto';

@Injectable()
export class ProposalsService {
  constructor(
    private readonly repository: ProposalsRepository,
    private readonly notifications: NotificationService,
  ) {}

  async submitProposal(userId: string, jobId: string, dto: CreateProposalDto) {
    const freelancer = await this.repository.findFreelancer(userId);
    if (!freelancer)
      throw new ForbiddenException('A freelancer profile is required.');
    const job = await this.repository.findJob(jobId);
    if (!job || job.status !== JobStatus.OPEN) throw new NotFoundException();
    if (job.category === JobCategory.EMPLOYMENT)
      throw new BadRequestException(
        'Use a hiring application for employment jobs.',
      );
    if (job.client.userId === userId)
      throw new BadRequestException('You cannot apply to your own job.');
    let proposal: Awaited<ReturnType<ProposalsRepository['create']>>;
    try {
      proposal = await this.repository.create({
        jobId,
        freelancerProfileId: freelancer.id,
        coverLetter: dto.coverLetter.trim(),
        bidAmount: dto.bidAmount,
        currency: job.currency,
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('You have already proposed for this job.');
      }
      throw error;
    }
    if (!proposal) {
      throw new ConflictException(
        'This opportunity closed before your proposal was saved.',
      );
    }
    await this.notifications.notify(
      job.client.userId,
      'NEW_PROPOSAL',
      'New proposal received',
      `${freelancer.headline || 'A freelancer'} applied to ${job.title}.`,
      { jobId, proposalId: proposal.id },
    );
    return proposal;
  }

  async listForJob(userId: string, jobId: string, page = 1, limit = 20) {
    const [client, job] = await Promise.all([
      this.repository.findClient(userId),
      this.repository.findJob(jobId),
    ]);
    if (!job) throw new NotFoundException();
    if (!client || client.id !== job.clientProfileId)
      throw new ForbiddenException();
    return this.repository.listForJob(jobId, page, Math.min(limit, 100));
  }

  listMine(userId: string, page = 1, limit = 20) {
    return this.repository.listForFreelancer(
      userId,
      page,
      Math.min(limit, 100),
    );
  }

  async get(userId: string, proposalId: string) {
    const proposal = await this.repository.findProposal(proposalId);
    if (!proposal) throw new NotFoundException();
    if (
      ![proposal.job.client.userId, proposal.freelancer.userId].includes(userId)
    ) {
      throw new ForbiddenException();
    }
    return proposal;
  }

  async counter(userId: string, proposalId: string, dto: CounterOfferDto) {
    const proposal = await this.get(userId, proposalId);
    if (
      proposal.status !== ProposalStatus.PENDING &&
      proposal.status !== ProposalStatus.SHORTLISTED
    ) {
      throw new BadRequestException('This proposal is no longer negotiable.');
    }
    if (proposal.job.status !== JobStatus.OPEN)
      throw new BadRequestException('This job is not open.');
    const activeOffer = proposal.offers[0];
    const currentSenderId =
      activeOffer?.senderUserId ?? proposal.freelancer.userId;
    if (currentSenderId === userId)
      throw new ConflictException('Wait for the other party to respond.');
    const created = await this.repository.counterOffer({
      proposalId,
      currentVersion: proposal.offerVersion,
      senderUserId: userId,
      amount: dto.amount,
      currency: proposal.job.currency,
      message: dto.message,
    });
    if (!created)
      throw new ConflictException(
        'The proposal changed. Reload and try again.',
      );
    const recipientId =
      userId === proposal.job.client.userId
        ? proposal.freelancer.userId
        : proposal.job.client.userId;
    await this.notifications.notify(
      recipientId,
      'PROPOSAL_COUNTER_OFFER',
      'New counter-offer',
      `A new ${proposal.job.currency} ${dto.amount.toFixed(2)} offer was sent for ${proposal.job.title}.`,
      { jobId: proposal.jobId, proposalId, offerId: created.id },
    );
    return created;
  }

  async accept(userId: string, proposalId: string) {
    const proposal = await this.get(userId, proposalId);
    if (
      proposal.status !== ProposalStatus.PENDING &&
      proposal.status !== ProposalStatus.SHORTLISTED
    ) {
      throw new BadRequestException('This proposal cannot be accepted.');
    }
    if (proposal.job.status !== JobStatus.OPEN)
      throw new ConflictException('This job is no longer open.');
    const activeOffer = proposal.offers[0];
    const offerSenderId =
      activeOffer?.senderUserId ?? proposal.freelancer.userId;
    if (offerSenderId === userId)
      throw new ForbiddenException(
        'Only the recipient can accept the current offer.',
      );
    const amount = Number(activeOffer?.amount ?? proposal.bidAmount);
    let result: Awaited<ReturnType<ProposalsRepository['award']>>;
    try {
      result = await this.repository.award({
        proposalId,
        jobId: proposal.jobId,
        clientProfileId: proposal.job.clientProfileId,
        freelancerProfileId: proposal.freelancerProfileId,
        freelancerUserId: proposal.freelancer.userId,
        clientUserId: proposal.job.client.userId,
        expectedOfferVersion: proposal.offerVersion,
        amount,
        currency: proposal.job.currency,
        type: proposal.job.type,
      });
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === 'PROPOSAL_AWARD_CONFLICT'
      ) {
        throw new ConflictException(
          'Another proposal was accepted or this offer changed.',
        );
      }
      if (
        error instanceof Error &&
        error.message === 'PROPOSAL_AWARD_ACCOUNT_CLOSED'
      ) {
        throw new ConflictException(
          'An account involved in this proposal is closed.',
        );
      }
      throw error;
    }
    if (!result)
      throw new ConflictException(
        'Another proposal was accepted or this offer changed.',
      );
    await Promise.all([
      this.notifications.notify(
        proposal.freelancer.userId,
        'PROPOSAL_ACCEPTED',
        'Proposal accepted',
        `Your proposal for ${proposal.job.title} was accepted.`,
        { jobId: proposal.jobId, proposalId, contractId: result.contract.id },
      ),
      this.notifications.notify(
        proposal.job.client.userId,
        'CONTRACT_CREATED',
        'Contract created',
        `A contract for ${proposal.job.title} is ready.`,
        { jobId: proposal.jobId, proposalId, contractId: result.contract.id },
      ),
    ]);
    return result;
  }

  async updateStatus(
    userId: string,
    proposalId: string,
    status: ProposalStatus,
  ) {
    const proposal = await this.get(userId, proposalId);
    const isClient = proposal.job.client.userId === userId;
    const isFreelancer = proposal.freelancer.userId === userId;
    if (status === ProposalStatus.WITHDRAWN && !isFreelancer)
      throw new ForbiddenException();
    if (
      (status === ProposalStatus.DECLINED ||
        status === ProposalStatus.SHORTLISTED) &&
      !isClient
    ) {
      throw new ForbiddenException();
    }
    if (
      status !== ProposalStatus.WITHDRAWN &&
      status !== ProposalStatus.DECLINED &&
      status !== ProposalStatus.SHORTLISTED
    ) {
      throw new BadRequestException(
        'Use the accept endpoint to award a proposal.',
      );
    }
    const updated = await this.repository.updateStatus(proposalId, status);
    if (!updated.count)
      throw new ConflictException('This proposal has already been processed.');
    const recipientId = isClient
      ? proposal.freelancer.userId
      : proposal.job.client.userId;
    await this.notifications.notify(
      recipientId,
      `PROPOSAL_${status}`,
      status === ProposalStatus.SHORTLISTED
        ? 'Proposal shortlisted'
        : `Proposal ${status.toLowerCase()}`,
      `The proposal for ${proposal.job.title} was updated.`,
      { jobId: proposal.jobId, proposalId },
    );
    return this.repository.findProposal(proposalId);
  }
}
