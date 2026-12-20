import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AccountStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AdminListQueryDto } from './admin.dto';

export type Page<T> = { items: T[]; page: number; limit: number; total: number; pages: number };
type AuditChange = { actorUserId: string; action: string; entityType: string; entityId: string; reason: string; before?: Prisma.InputJsonValue; after?: Prisma.InputJsonValue };

export abstract class AdminServiceBase {
  constructor(protected readonly db: PrismaService) {}
  protected async assertAdmin(userId: string) {
    const admin = await this.db.user.findFirst({
      where: { id: userId, isAdmin: true, accountStatus: AccountStatus.ACTIVE },
      select: { id: true },
    });
    if (!admin) throw new ForbiddenException('Administrator access required.');
  }

  protected async audit(tx: Prisma.TransactionClient, change: AuditChange) {
    await tx.auditLog.create({
      data: {
        actorUserId: change.actorUserId,
        action: change.action,
        entityType: change.entityType,
        entityId: change.entityId,
        metadata: {
          reason: change.reason.trim(),
          ...(change.before !== undefined ? { before: change.before } : {}),
          ...(change.after !== undefined ? { after: change.after } : {}),
        },
      },
    });
  }

  protected page<T>(
    items: T[],
    query: AdminListQueryDto,
    total: number,
  ): Page<T> {
    return {
      items,
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.ceil(total / query.limit),
    };
  }

  protected createdAtFilter(query: AdminListQueryDto, field = 'createdAt') {
    if (!query.from && !query.to) return {};
    return {
      [field]: {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      },
    };
  }

  protected enumFilter(value: string | undefined, allowed: readonly string[]) {
    if (!value || value === 'ALL') return undefined;
    if (!allowed.includes(value))
      throw new BadRequestException('Invalid filter value.');
    return value;
  }

  protected normalizeAlias(alias: string) {
    return alias.normalize('NFKC').trim().toLocaleLowerCase('en-US');
  }

  protected canonicalHost(value: string) {
    try {
      return new URL(value).hostname;
    } catch {
      return 'invalid-url';
    }
  }

  protected sanitizeOperationalError(value: string | null) {
    if (!value) return value;
    return value
      .replace(/https?:\/\/[^\s]+/gi, '[URL]')
      .replace(
        /\b(bearer|token|secret|password|authorization|x-amz-signature)\s*[:=]?\s*[^\s,&;]+/gi,
        '$1=[redacted]',
      )
      .replace(
        /([?&](?:token|secret|password|signature|x-amz-signature)=)[^&\s]+/gi,
        '$1[redacted]',
      )
      .slice(0, 500);
  }
}
