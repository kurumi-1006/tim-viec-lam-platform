import { Injectable } from '@nestjs/common';
import {
  JobCategory,
  ContractType,
  JobStatus,
  ProposalOfferStatus,
  ProposalStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

@Injectable()
export class ProposalsRepository {
  constructor(private readonly db: PrismaService) {}

  findFreelancer(userId: string) {
    return this.db.freelancerProfile.findUnique({ where: { userId } });
  }

  findClient(userId: string) {
    return this.db.clientProfile.findUnique({ where: { userId } });
  }

  findJob(jobId: string) {
    return this.db.job.findUnique({
      where: { id: jobId },
      include: { client: true },
    });
  }

  create(data: Prisma.ProposalUncheckedCreateInput) {
    return this.db.$transaction(async (tx) => {
      const [job] = await tx.$queryRaw<
        Array<{ status: JobStatus; category: JobCategory }>
      >`SELECT "status", "category" FROM "Job" WHERE "id" = ${data.jobId}::uuid FOR UPDATE`;
      if (
        !job ||
        job.status !== JobStatus.OPEN ||
        job.category === JobCategory.EMPLOYMENT
      ) {
        return null;
      }
      return tx.proposal.create({ data });
    });
  }

  findProposal(id: string) {
    return this.db.proposal.findUnique({
      where: { id },
      include: {
        job: { include: { client: true } },
        freelancer: true,
        offers: { orderBy: { version: 'desc' }, take: 1 },
      },
    });
  }

  async listForJob(jobId: string, page: number, limit: number) {
    const where = { jobId };
    const [items, total] = await this.db.$transaction([
      this.db.proposal.findMany({
        where,
        include: {
          freelancer: { include: { skills: { include: { skill: true } } } },
          offers: { orderBy: { version: 'desc' } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.proposal.count({ where }),
    ]);
    return { items, page, limit, total, pages: Math.ceil(total / limit) };
  }

  async listForFreelancer(userId: string, page: number, limit: number) {
    const where = { freelancer: { userId } };
    const [items, total] = await this.db.$transaction([
      this.db.proposal.findMany({
        where,
        include: { job: true, offers: { orderBy: { version: 'desc' } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.proposal.count({ where }),
    ]);
    return { items, page, limit, total, pages: Math.ceil(total / limit) };
  }

  async counterOffer(input: {
    proposalId: string;
    currentVersion: number;
    senderUserId: string;
    amount: number;
    currency: string;
    message: string;
  }) {
    return this.db.$transaction(async (tx) => {
      const claimed = await tx.proposal.updateMany({
        where: {
          id: input.proposalId,
          offerVersion: input.currentVersion,
          status: { in: [ProposalStatus.PENDING, ProposalStatus.SHORTLISTED] },
          job: { status: JobStatus.OPEN },
        },
        data: { offerVersion: { increment: 1 } },
      });
      if (!claimed.count) return null;
      await tx.proposalOffer.updateMany({
        where: {
          proposalId: input.proposalId,
          status: ProposalOfferStatus.ACTIVE,
        },
        data: { status: ProposalOfferStatus.SUPERSEDED },
      });
      return tx.proposalOffer.create({
        data: {
          proposalId: input.proposalId,
          version: input.currentVersion + 1,
          senderUserId: input.senderUserId,
          amount: input.amount,
          currency: input.currency,
          message: input.message.trim(),
        },
      });
    });
  }

  async updateStatus(proposalId: string, status: ProposalStatus) {
    const fromStatuses =
      status === ProposalStatus.SHORTLISTED
        ? [ProposalStatus.PENDING]
        : [ProposalStatus.PENDING, ProposalStatus.SHORTLISTED];

    return this.db.proposal.updateMany({
      where: {
        id: proposalId,
        status: { in: fromStatuses },
        job: { status: JobStatus.OPEN },
      },
      data: { status },
    });
  }

  async award(input: {
    proposalId: string;
    jobId: string;
    clientProfileId: string;
    freelancerProfileId: string;
    freelancerUserId: string;
    clientUserId: string;
    expectedOfferVersion: number;
    amount: number;
    currency: string;
    type: ContractType;
  }) {
    return this.db.$transaction(async (tx) => {
      const accountRows = await tx.$queryRaw<
        Array<{ id: string; accountStatus: string }>
      >`
        SELECT "id", "accountStatus" FROM "User"
        WHERE "id" IN (${input.clientUserId}::uuid, ${input.freelancerUserId}::uuid)
        ORDER BY "id" FOR UPDATE
      `;
      if (
        accountRows.length !== 2 ||
        accountRows.some((row) => row.accountStatus !== 'ACTIVE')
      ) {
        throw new Error('PROPOSAL_AWARD_ACCOUNT_CLOSED');
      }
      const claimedJob = await tx.job.updateMany({
        where: {
          id: input.jobId,
          status: JobStatus.OPEN,
          contracts: { none: {} },
        },
        data: { status: JobStatus.IN_PROGRESS, closedAt: new Date() },
      });
      if (!claimedJob.count) return null;

      const claimedProposal = await tx.proposal.updateMany({
        where: {
          id: input.proposalId,
          offerVersion: input.expectedOfferVersion,
          status: { in: [ProposalStatus.PENDING, ProposalStatus.SHORTLISTED] },
        },
        data: { status: ProposalStatus.ACCEPTED },
      });
      if (!claimedProposal.count) throw new Error('PROPOSAL_AWARD_CONFLICT');

      await tx.proposal.updateMany({
        where: {
          jobId: input.jobId,
          id: { not: input.proposalId },
          status: { in: [ProposalStatus.PENDING, ProposalStatus.SHORTLISTED] },
        },
        data: { status: ProposalStatus.DECLINED },
      });
      await tx.proposalOffer.updateMany({
        where: {
          proposalId: input.proposalId,
          status: ProposalOfferStatus.ACTIVE,
        },
        data: { status: ProposalOfferStatus.ACCEPTED },
      });
      const proposal = await tx.proposal.findUniqueOrThrow({
        where: { id: input.proposalId },
      });
      const contract = await tx.contract.create({
        data: {
          proposalId: input.proposalId,
          jobId: input.jobId,
          clientProfileId: input.clientProfileId,
          freelancerProfileId: input.freelancerProfileId,
          type: input.type,
          fixedAmount: input.type === ContractType.FIXED ? input.amount : null,
          hourlyRate: input.type === ContractType.HOURLY ? input.amount : null,
          currency: input.currency,
        },
        include: { job: true, client: true, freelancer: true },
      });
      await tx.conversation.create({
        data: {
          contractId: contract.id,
          clientUserId: input.clientUserId,
          freelancerUserId: input.freelancerUserId,
        },
      });
      return { proposal, contract };
    });
  }
}
