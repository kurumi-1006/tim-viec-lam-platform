import { Injectable } from '@nestjs/common';
import { AccountMode, AccountStatus } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

@Injectable()
export class AuthRepository {
  constructor(private readonly db: PrismaService) {}

  findUserByEmail(email: string) {
    return this.db.user.findUnique({ where: { email } });
  }

  findOrCreateOAuthUser(input: { email: string; displayName: string }) {
    return this.db.$transaction(async (tx) => {
      const user = await tx.user.upsert({
        where: { email: input.email },
        update: { emailVerifiedAt: new Date() },
        create: {
          email: input.email,
          displayName: input.displayName,
          emailVerifiedAt: new Date(),
          freelancer: { create: {} },
          client: { create: { companyName: input.displayName } },
          wallet: { create: {} },
        },
      });
      await Promise.all([
        tx.freelancerProfile.upsert({
          where: { userId: user.id },
          update: {},
          create: { userId: user.id },
        }),
        tx.clientProfile.upsert({
          where: { userId: user.id },
          update: {},
          create: { userId: user.id, companyName: input.displayName },
        }),
        tx.wallet.upsert({
          where: { userId: user.id },
          update: {},
          create: { userId: user.id },
        }),
      ]);
      return user;
    });
  }

  createSession(userId: string, tokenHash: string, expiresAt: Date) {
    return this.db.$transaction(async (tx) => {
      const accounts = await tx.$queryRaw<
        Array<{ accountStatus: AccountStatus }>
      >`
        SELECT "accountStatus" FROM "User"
        WHERE "id" = ${userId}::uuid
        FOR UPDATE
      `;
      if (
        accounts.length !== 1 ||
        accounts[0].accountStatus !== AccountStatus.ACTIVE
      ) {
        return null;
      }
      return tx.refreshToken.create({ data: { userId, tokenHash, expiresAt } });
    });
  }

  findRefreshToken(tokenHash: string) {
    return this.db.refreshToken.findFirst({
      where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
      include: { user: true },
    });
  }

  async rotateSession(
    oldId: string,
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ) {
    return this.db.$transaction(async (tx) => {
      const accounts = await tx.$queryRaw<
        Array<{ accountStatus: AccountStatus }>
      >`
        SELECT "accountStatus" FROM "User"
        WHERE "id" = ${userId}::uuid
        FOR UPDATE
      `;
      if (
        accounts.length !== 1 ||
        accounts[0].accountStatus !== AccountStatus.ACTIVE
      ) {
        return null;
      }
      const revoked = await tx.refreshToken.updateMany({
        where: {
          id: oldId,
          userId,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { revokedAt: new Date() },
      });
      if (!revoked.count) return null;
      return tx.refreshToken.create({ data: { userId, tokenHash, expiresAt } });
    });
  }

  findActiveSession(sessionId: string, userId: string) {
    return this.db.refreshToken.findFirst({
      where: {
        id: sessionId,
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        user: { accountStatus: AccountStatus.ACTIVE },
      },
      select: { userId: true },
    });
  }

  async findActiveSessionIds(sessionIds: string[]) {
    if (!sessionIds.length) return [];
    const activeIds: string[] = [];
    for (let index = 0; index < sessionIds.length; index += 500) {
      const sessions = await this.db.refreshToken.findMany({
        where: {
          id: { in: sessionIds.slice(index, index + 500) },
          revokedAt: null,
          expiresAt: { gt: new Date() },
          user: { accountStatus: AccountStatus.ACTIVE },
        },
        select: { id: true },
      });
      activeIds.push(...sessions.map((session) => session.id));
    }
    return activeIds;
  }

  listSessions(userId: string) {
    return this.db.refreshToken.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  revokeSession(userId: string, id: string) {
    return this.db.refreshToken.updateMany({
      where: { id, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  revokeSessionByHash(userId: string, tokenHash: string) {
    return this.db.refreshToken.updateMany({
      where: { userId, tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  revokeAllSessions(userId: string) {
    return this.db.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  setMode(userId: string, mode: AccountMode) {
    return this.db.user.update({
      where: { id: userId },
      data: { activeMode: mode },
    });
  }

  async requestAccountClosure(userId: string) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { accountStatus: true },
      });
      if (!user) return { status: 'UNAVAILABLE' as const };
      if (user.accountStatus === AccountStatus.CLOSING) {
        const existing = await tx.accountClosureRequest.findUnique({
          where: { userId },
        });
        if (existing)
          return { status: 'CLOSING' as const, requestId: existing.id };
        const recreated = await tx.accountClosureRequest.create({
          data: { userId },
        });
        return { status: 'CLOSING' as const, requestId: recreated.id };
      }
      if (user.accountStatus !== AccountStatus.ACTIVE)
        return { status: 'UNAVAILABLE' as const };

      const activeContracts = await tx.contract.count({
        where: {
          status: 'ACTIVE',
          OR: [{ client: { userId } }, { freelancer: { userId } }],
        },
      });
      if (activeContracts > 0) return { status: 'ACTIVE_CONTRACTS' as const };

      const updated = await tx.user.updateMany({
        where: { id: userId, accountStatus: AccountStatus.ACTIVE },
        data: { accountStatus: AccountStatus.CLOSING },
      });
      if (!updated.count) return { status: 'UNAVAILABLE' as const };
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      const request = await tx.accountClosureRequest.create({
        data: { userId },
      });
      return { status: 'CLOSING' as const, requestId: request.id };
    });
  }

  async finalizeAccountClosure(userId: string) {
    const email = `closed+${userId}@deleted.timvieclam.local`;
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      const currentUser = await tx.user.findUnique({
        where: { id: userId },
        select: { accountStatus: true },
      });
      if (!currentUser) return false;
      if (currentUser.accountStatus === AccountStatus.CLOSED) return true;
      const activeContracts = await tx.contract.count({
        where: {
          status: 'ACTIVE',
          OR: [{ client: { userId } }, { freelancer: { userId } }],
        },
      });
      if (activeContracts > 0) return false;
      const user = await tx.user.updateMany({
        where: { id: userId, accountStatus: AccountStatus.CLOSING },
        data: {
          accountStatus: AccountStatus.CLOSED,
          closedAt: new Date(),
          email,
          displayName: 'Closed account',
        },
      });
      if (!user.count) return false;
      const openJobs = await tx.job.findMany({
        where: {
          client: { userId },
          status: { in: ['DRAFT', 'OPEN', 'PAUSED'] },
          contracts: { none: {} },
        },
        select: { id: true },
      });
      if (openJobs.length) {
        await tx.job.updateMany({
          where: { id: { in: openJobs.map((job) => job.id) } },
          data: { status: 'CANCELLED', closedAt: new Date() },
        });
        await tx.proposal.updateMany({
          where: {
            jobId: { in: openJobs.map((job) => job.id) },
            status: { in: ['PENDING', 'SHORTLISTED'] },
          },
          data: { status: 'DECLINED' },
        });
      }
      const freelancer = await tx.freelancerProfile.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (freelancer) {
        await tx.portfolioItem.deleteMany({
          where: { profileId: freelancer.id },
        });
        await tx.freelancerSkill.deleteMany({
          where: { profileId: freelancer.id },
        });
        await tx.freelancerProfile.update({
          where: { id: freelancer.id },
          data: {
            headline: 'Closed account',
            bio: '',
            location: null,
            hourlyRate: null,
            avatarUrl: null,
          },
        });
      }
      await tx.clientProfile.updateMany({
        where: { userId },
        data: {
          companyName: 'Closed account',
          website: null,
          description: '',
          location: null,
        },
      });
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return true;
    });
  }
}
