import { Injectable } from '@nestjs/common';
import {
  ContractCancellationStatus,
  ContractStatus,
  JobStatus,
  LedgerType,
  MilestoneStatus,
  ProposalStatus,
  TimeEntryStatus,
} from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

@Injectable()
export class ContractsRepository {
  constructor(private readonly db: PrismaService) {}

  findContract(id: string) {
    return this.db.contract.findUnique({
      where: { id },
      include: { client: true, freelancer: true, job: true },
    });
  }

  async listForUser(userId: string, page: number, limit: number) {
    const [freelancer, client] = await Promise.all([
      this.db.freelancerProfile.findUnique({
        where: { userId },
        select: { id: true },
      }),
      this.db.clientProfile.findUnique({
        where: { userId },
        select: { id: true },
      }),
    ]);
    const where = {
      OR: [
        ...(freelancer ? [{ freelancerProfileId: freelancer.id }] : []),
        ...(client ? [{ clientProfileId: client.id }] : []),
      ],
    };
    const [items, total] = await this.db.$transaction([
      this.db.contract.findMany({
        where,
        include: {
          job: true,
          client: true,
          freelancer: true,
          milestones: true,
          timeEntries: true,
          cancellationRequests: { orderBy: { createdAt: 'desc' } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.contract.count({ where }),
    ]);
    return { items, page, limit, total, pages: Math.ceil(total / limit) };
  }

  async createMilestone(input: {
    contractId: string;
    title: string;
    description: string;
    amount: number;
    dueAt?: Date;
    maximum: number;
  }) {
    return this.db.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<
        Array<{ status: ContractStatus; type: string }>
      >`
        SELECT "status", "type" FROM "Contract" WHERE "id" = ${input.contractId}::uuid FOR UPDATE
      `;
      if (
        !locked[0] ||
        locked[0].status !== ContractStatus.ACTIVE ||
        locked[0].type !== 'FIXED'
      ) {
        throw new Error('CONTRACT_NOT_ACTIVE');
      }
      const sum = await tx.milestone.aggregate({
        where: { contractId: input.contractId },
        _sum: { amount: true },
      });
      if (Number(sum._sum.amount ?? 0) + input.amount > input.maximum)
        return null;
      return tx.milestone.create({
        data: {
          contractId: input.contractId,
          title: input.title,
          description: input.description,
          amount: input.amount,
          dueAt: input.dueAt,
        },
      });
    });
  }

  findMilestoneForSubmit(id: string) {
    return this.db.milestone.findUnique({
      where: { id },
      include: {
        contract: { include: { freelancer: true, client: true, job: true } },
      },
    });
  }

  async submitMilestone(id: string) {
    const updated = await this.db.milestone.updateMany({
      where: {
        id,
        status: MilestoneStatus.FUNDED,
        contract: { status: ContractStatus.ACTIVE },
      },
      data: { status: MilestoneStatus.SUBMITTED },
    });
    if (!updated.count) return null;
    return this.db.milestone.findUnique({ where: { id } });
  }

  createTimeEntry(input: {
    contractId: string;
    description: string;
    minutes: number;
    startedAt: Date;
    endedAt: Date;
  }) {
    return this.db.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<
        Array<{ status: ContractStatus; type: string }>
      >`
        SELECT "status", "type" FROM "Contract" WHERE "id" = ${input.contractId}::uuid FOR UPDATE
      `;
      if (
        !locked[0] ||
        locked[0].status !== ContractStatus.ACTIVE ||
        locked[0].type !== 'HOURLY'
      )
        return null;
      return tx.timeEntry.create({
        data: { ...input, status: TimeEntryStatus.SUBMITTED },
      });
    });
  }

  async completeContract(contractId: string, jobId: string) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Contract" WHERE "id" = ${contractId}::uuid FOR UPDATE`;
      const pendingCancellation = await tx.contractCancellationRequest.count({
        where: { contractId, status: ContractCancellationStatus.PENDING },
      });
      if (pendingCancellation)
        throw new Error('CONTRACT_CANCELLATION_PENDING');
      const [milestones, timeEntries] = await Promise.all([
        tx.milestone.count({
          where: {
            contractId,
            status: {
              notIn: [MilestoneStatus.RELEASED, MilestoneStatus.REJECTED],
            },
          },
        }),
        tx.timeEntry.count({
          where: { contractId, status: TimeEntryStatus.SUBMITTED },
        }),
      ]);
      if (milestones || timeEntries)
        throw new Error('CONTRACT_HAS_OUTSTANDING');
      const updated = await tx.contract.updateMany({
        where: { id: contractId, status: ContractStatus.ACTIVE },
        data: { status: ContractStatus.COMPLETED },
      });
      if (!updated.count) return false;
      await tx.job.update({
        where: { id: jobId },
        data: { status: JobStatus.COMPLETED, closedAt: new Date() },
      });
      return true;
    });
  }

  async countOutstanding(contractId: string) {
    const [milestones, timeEntries] = await Promise.all([
      this.db.milestone.count({
        where: {
          contractId,
          status: {
            notIn: [MilestoneStatus.RELEASED, MilestoneStatus.REJECTED],
          },
        },
      }),
      this.db.timeEntry.count({
        where: { contractId, status: TimeEntryStatus.SUBMITTED },
      }),
    ]);
    return { milestones, timeEntries };
  }

  async requestCancellation(
    contractId: string,
    requesterUserId: string,
    reason: string,
  ) {
    return this.db.$transaction(async (tx) => {
      const [contract] = await tx.$queryRaw<
        Array<{ status: ContractStatus }>
      >`SELECT "status" FROM "Contract" WHERE "id" = ${contractId}::uuid FOR UPDATE`;
      if (!contract || contract.status !== ContractStatus.ACTIVE) return null;
      const pending = await tx.contractCancellationRequest.findFirst({
        where: { contractId, status: ContractCancellationStatus.PENDING },
        select: { id: true },
      });
      if (pending) return null;
      return tx.contractCancellationRequest.create({
        data: { contractId, requesterUserId, reason },
      });
    });
  }

  findCancellationRequest(id: string) {
    return this.db.contractCancellationRequest.findUnique({
      where: { id },
      include: {
        contract: { include: { client: true, freelancer: true, job: true } },
      },
    });
  }

  async respondCancellation(
    id: string,
    respondentUserId: string,
    accept: boolean,
  ) {
    return this.db.$transaction(async (tx) => {
      const request = await tx.contractCancellationRequest.findUnique({
        where: { id },
        include: { contract: true },
      });
      if (!request || request.status !== ContractCancellationStatus.PENDING)
        return null;
      if (accept && request.contract.currency.toUpperCase() !== 'USD')
        throw new Error('CONTRACT_CURRENCY_UNSUPPORTED');
      const responded = await tx.contractCancellationRequest.updateMany({
        where: {
          id,
          status: ContractCancellationStatus.PENDING,
          requesterUserId: { not: respondentUserId },
        },
        data: {
          status: accept
            ? ContractCancellationStatus.ACCEPTED
            : ContractCancellationStatus.REJECTED,
          respondedAt: new Date(),
        },
      });
      if (!responded.count) return null;
      if (!accept) return { cancelled: false };

      const contractUpdate = await tx.contract.updateMany({
        where: { id: request.contractId, status: ContractStatus.ACTIVE },
        data: { status: ContractStatus.CANCELLED },
      });
      if (!contractUpdate.count) throw new Error('CONTRACT_NOT_ACTIVE');

      const funded = await tx.milestone.findMany({
        where: {
          contractId: request.contractId,
          status: { in: [MilestoneStatus.FUNDED, MilestoneStatus.SUBMITTED] },
        },
        select: { id: true, title: true, amount: true },
      });
      const client = await tx.contract.findUniqueOrThrow({
        where: { id: request.contractId },
        include: { client: true, job: true },
      });
      if (funded.length) {
        const wallet = await tx.wallet.findUniqueOrThrow({
          where: { userId: client.client.userId },
        });
        if (wallet.currency.toUpperCase() !== 'USD')
          throw new Error('WALLET_CURRENCY_UNSUPPORTED');
        await tx.milestone.updateMany({
          where: {
            id: { in: funded.map((item) => item.id) },
            status: { in: [MilestoneStatus.FUNDED, MilestoneStatus.SUBMITTED] },
          },
          data: { status: MilestoneStatus.REJECTED },
        });
        const total = funded.reduce(
          (sum, item) => sum + Number(item.amount),
          0,
        );
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: { increment: total } },
        });
        await tx.ledgerTransaction.createMany({
          data: funded.map((item) => ({
            walletId: wallet.id,
            type: LedgerType.REFUND,
            amount: item.amount,
            description: `Refund for cancelled contract milestone ${item.title}`,
            referenceType: 'MILESTONE',
            referenceId: item.id,
          })),
        });
      }
      await tx.timeEntry.updateMany({
        where: {
          contractId: request.contractId,
          status: TimeEntryStatus.SUBMITTED,
        },
        data: { status: TimeEntryStatus.REJECTED },
      });
      await tx.job.update({
        where: { id: request.contract.jobId },
        data: { status: JobStatus.CANCELLED, closedAt: new Date() },
      });
      await tx.proposal.updateMany({
        where: {
          jobId: request.contract.jobId,
          status: { in: [ProposalStatus.PENDING, ProposalStatus.SHORTLISTED] },
        },
        data: { status: ProposalStatus.DECLINED },
      });
      return {
        cancelled: true,
        refundedAmount: funded.reduce(
          (sum, item) => sum + Number(item.amount),
          0,
        ),
      };
    });
  }
}
