import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AccountClosureStatus } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { AiService } from '../../ai/services/ai.service';
import { AuthRepository } from '../repositories/auth.repository';

const POLL_INTERVAL_MS = 15_000;
const LOCK_TIMEOUT_MS = 5 * 60_000;

@Injectable()
export class AccountClosureProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AccountClosureProcessor.name);
  private timer?: ReturnType<typeof setInterval>;
  private running = false;

  constructor(
    private readonly config: ConfigService,
    private readonly db: PrismaService,
    private readonly ai: AiService,
    private readonly auth: AuthRepository,
  ) {}

  onModuleInit() {
    if (
      this.config.get<string>('BACKGROUND_WORKERS_ENABLED', 'true') !== 'true'
    )
      return;
    void this.processDueRequests();
    this.timer = setInterval(
      () => void this.processDueRequests(),
      POLL_INTERVAL_MS,
    );
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async processDueRequests() {
    if (this.running) return;
    this.running = true;
    try {
      const now = new Date();
      const staleBefore = new Date(now.getTime() - LOCK_TIMEOUT_MS);
      const due = await this.db.accountClosureRequest.findMany({
        where: {
          OR: [
            {
              status: AccountClosureStatus.PENDING,
              nextAttemptAt: { lte: now },
            },
            {
              status: AccountClosureStatus.FAILED,
              nextAttemptAt: { lte: now },
            },
            {
              status: AccountClosureStatus.PROCESSING,
              lockedAt: { lt: staleBefore },
            },
          ],
        },
        select: { id: true, userId: true, status: true },
        orderBy: { requestedAt: 'asc' },
        take: 10,
      });

      for (const request of due) {
        const claim = await this.db.accountClosureRequest.updateMany({
          where: {
            id: request.id,
            OR: [
              {
                status: AccountClosureStatus.PENDING,
                nextAttemptAt: { lte: now },
              },
              {
                status: AccountClosureStatus.FAILED,
                nextAttemptAt: { lte: now },
              },
              {
                status: AccountClosureStatus.PROCESSING,
                lockedAt: { lt: staleBefore },
              },
            ],
          },
          data: {
            status: AccountClosureStatus.PROCESSING,
            lockedAt: now,
            attempts: { increment: 1 },
            lastError: null,
          },
        });
        if (!claim.count) continue;

        try {
          await this.ai.deletePersonalData(request.userId);
          const finalized = await this.auth.finalizeAccountClosure(
            request.userId,
          );
          if (!finalized)
            throw new Error('Account finalization did not complete.');
          await this.db.accountClosureRequest.updateMany({
            where: { id: request.id, status: AccountClosureStatus.PROCESSING },
            data: {
              status: AccountClosureStatus.COMPLETED,
              completedAt: new Date(),
              lockedAt: null,
              lastError: null,
            },
          });
        } catch (error) {
          const attempts = await this.getAttemptCount(request.id);
          const delayMs = Math.min(
            24 * 60 * 60_000,
            60_000 * 2 ** Math.min(attempts, 10),
          );
          await this.db.accountClosureRequest
            .updateMany({
              where: {
                id: request.id,
                status: AccountClosureStatus.PROCESSING,
              },
              data: {
                status: AccountClosureStatus.FAILED,
                nextAttemptAt: new Date(Date.now() + delayMs),
                lockedAt: null,
                lastError: safeErrorName(error),
              },
            })
            .catch(() => undefined);
          this.logger.error(
            `Account closure task ${request.id} failed; it will be retried.`,
          );
        }
      }
    } catch {
      this.logger.error(
        'Account closure queue could not be polled; it will retry.',
      );
    } finally {
      this.running = false;
    }
  }

  private async getAttemptCount(id: string) {
    const request = await this.db.accountClosureRequest.findUnique({
      where: { id },
      select: { attempts: true },
    });
    return request?.attempts ?? 1;
  }
}

function safeErrorName(error: unknown) {
  return error instanceof Error ? error.name.slice(0, 80) : 'UnknownError';
}
