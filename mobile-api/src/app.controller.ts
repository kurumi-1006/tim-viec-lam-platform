import {
  Controller,
  Get,
  Headers,
  HttpStatus,
  Res,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { HeadBucketCommand } from '@aws-sdk/client-s3';
import IORedis from 'ioredis';
import { timingSafeEqual } from 'node:crypto';
import { PrismaService } from './infrastructure/database/prisma.service';
import { MailService } from './infrastructure/mail/mail.service';
import { ApiMetricsService } from './common/api-metrics.service';
import { createS3Client } from './infrastructure/storage/s3-client';

@Controller()
export class AppController {
  constructor(
    private readonly db: PrismaService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
    private readonly metrics: ApiMetricsService,
  ) {}

  @Get('health')
  health() {
    return {
      status: 'ok',
      service: 'tim-viec-lam-mobile-api',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('metrics')
  metricsEndpoint(
    @Headers('authorization') authorization: string | undefined,
    @Res() response: Response,
  ) {
    const token = this.config.get<string>('METRICS_TOKEN');
    if (!token || !hasMetricsToken(authorization, token)) {
      response.status(HttpStatus.NOT_FOUND).send();
      return;
    }
    response
      .type('text/plain; version=0.0.4; charset=utf-8')
      .send(this.metrics.render());
  }

  @Get('health/ready')
  async readiness() {
    const dependencies = await Promise.all([
      this.check('postgres', async () => {
        await this.db.$queryRaw`SELECT 1`;
      }),
      this.check('redis', async () => {
        const redis = new IORedis(
          this.config.get<string>('REDIS_URL', 'redis://localhost:6379'),
          {
            lazyConnect: true,
            connectTimeout: 1500,
            maxRetriesPerRequest: 1,
            enableOfflineQueue: false,
          },
        );
        try {
          await redis.connect();
          await redis.ping();
        } finally {
          await redis.quit().catch(() => undefined);
        }
      }),
      this.check('minio', async () => {
        const s3 = createS3Client(this.config);
        try {
          await s3.send(
            new HeadBucketCommand({
              Bucket: this.config.get<string>('S3_BUCKET', 'timvieclam-files'),
            }),
          );
        } finally {
          s3.destroy();
        }
      }),
      this.config.get<string>('SMTP_HOST')
        ? this.check('smtp', async () => this.mail.verify())
        : Promise.resolve({ name: 'smtp', status: 'disabled' }),
    ]);
    const ready = dependencies.every(
      (dependency) =>
        dependency.status === 'ok' || dependency.status === 'disabled',
    );
    const response = {
      status: ready ? 'ok' : 'degraded',
      dependencies,
      timestamp: new Date().toISOString(),
    };
    if (!ready) throw new ServiceUnavailableException(response);
    return response;
  }

  private async check(name: string, run: () => Promise<unknown>) {
    try {
      await run();
      return { name, status: 'ok' };
    } catch {
      return { name, status: 'error' };
    }
  }
}

function hasMetricsToken(authorization: string | undefined, expected: string) {
  const received = authorization?.startsWith('Bearer ')
    ? Buffer.from(authorization.slice(7))
    : Buffer.alloc(0);
  const expectedBytes = Buffer.from(expected);
  return (
    received.length === expectedBytes.length &&
    timingSafeEqual(received, expectedBytes)
  );
}
