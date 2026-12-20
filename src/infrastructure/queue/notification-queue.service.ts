import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job, Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { PrismaService } from '../database/prisma.service';
import { MailService } from '../mail/mail.service';

const QUEUE_NAME = 'notification-email';
const DISPATCH_INTERVAL_MS = 10_000;

@Injectable()
export class NotificationQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationQueueService.name);
  private connection?: IORedis;
  private queue?: Queue;
  private worker?: Worker;
  private dispatchTimer?: NodeJS.Timeout;

  constructor(
    private readonly config: ConfigService,
    private readonly db: PrismaService,
    private readonly mail: MailService,
  ) {}

  onModuleInit() {
    if (!this.backgroundWorkersEnabled()) {
      this.logger.log('Background workers are disabled for this API instance.');
      return;
    }
    const redisUrl = this.config.get<string>('REDIS_URL');
    if (!redisUrl) {
      this.logger.warn('REDIS_URL is unset; email queue remains disabled.');
      return;
    }

    this.connection = new IORedis(redisUrl, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
      enableOfflineQueue: false,
    });
    this.connection.on('error', (error: Error) => {
      this.logger.warn(`Redis notification queue: ${error.message}`);
    });
    this.queue = new Queue(QUEUE_NAME, {
      connection: this.connection,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: 'exponential', delay: 1_000 },
        removeOnComplete: { age: 86_400, count: 1_000 },
        removeOnFail: { age: 604_800, count: 5_000 },
      },
    });
    this.queue.on('error', (error) =>
      this.logger.warn(`Notification queue: ${error.message}`),
    );
    this.worker = new Worker<{ outboxId: string }>(
      QUEUE_NAME,
      (job) => this.deliver(job),
      { connection: this.connection.duplicate() },
    );
    this.worker.on('error', (error) =>
      this.logger.warn(`Notification worker: ${error.message}`),
    );
    this.worker.on('failed', (job, error) => {
      if (!job || job.attemptsMade < Number(job.opts.attempts ?? 1)) return;
      const outboxId = (job.data as { outboxId?: string }).outboxId;
      if (!outboxId) return;
      void this.db.notificationOutbox
        .updateMany({
          where: { id: outboxId, status: 'QUEUED' },
          data: { status: 'FAILED', lastError: error.message },
        })
        .catch((updateError: unknown) =>
          this.logger.error(
            `Could not mark notification ${outboxId} failed: ${String(updateError)}`,
          ),
        );
    });

    this.dispatchTimer = setInterval(() => {
      void this.dispatchPending().catch((error: unknown) =>
        this.logger.warn(`Outbox dispatch failed: ${String(error)}`),
      );
    }, DISPATCH_INTERVAL_MS);
    this.dispatchTimer.unref();
    void this.dispatchPending().catch((error: unknown) =>
      this.logger.warn(`Initial outbox dispatch failed: ${String(error)}`),
    );
  }

  private backgroundWorkersEnabled() {
    return (
      this.config.get<string>('BACKGROUND_WORKERS_ENABLED', 'true') === 'true'
    );
  }

  async enqueue(outboxId: string) {
    if (!this.queue) return;
    try {
      await this.queue.add(
        'deliver-email',
        { outboxId },
        { jobId: `notification-${outboxId}` },
      );
      await this.db.notificationOutbox.updateMany({
        where: { id: outboxId, status: 'PENDING' },
        data: { status: 'QUEUED' },
      });
    } catch (error) {
      this.logger.warn(
        `Notification ${outboxId} remains in outbox: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async dispatchPending() {
    if (!this.queue) return;
    const pending = await this.db.notificationOutbox.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      take: 100,
      select: { id: true },
    });
    for (const item of pending) await this.enqueue(item.id);
  }

  private async deliver(job: Job<{ outboxId: string }>) {
    const item = await this.db.notificationOutbox.findUnique({
      where: { id: job.data.outboxId },
    });
    if (!item || item.status === 'DELIVERED') return;

    await this.db.notificationOutbox.update({
      where: { id: item.id },
      data: { status: 'QUEUED', attempts: { increment: 1 }, lastError: null },
    });
    try {
      await this.mail.send(item.recipientEmail, item.subject, item.body);
      await this.db.notificationOutbox.update({
        where: { id: item.id },
        data: { status: 'DELIVERED', deliveredAt: new Date(), lastError: null },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.db.notificationOutbox.update({
        where: { id: item.id },
        data: { lastError: message },
      });
      throw error;
    }
  }

  async onModuleDestroy() {
    if (this.dispatchTimer) clearInterval(this.dispatchTimer);
    await Promise.allSettled([this.worker?.close(), this.queue?.close()]);
    await this.connection?.quit().catch(() => undefined);
  }
}
