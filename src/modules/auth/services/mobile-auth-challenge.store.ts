import {
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import IORedis from 'ioredis';

const GOOGLE_NONCE_TTL_SECONDS = 300;

@Injectable()
export class MobileAuthChallengeStore implements OnModuleInit, OnModuleDestroy {
  private readonly redis?: IORedis;

  constructor(config: ConfigService) {
    const redisUrl = config.get<string>('REDIS_URL');
    if (redisUrl) {
      this.redis = new IORedis(redisUrl, {
        lazyConnect: true,
        connectTimeout: 2_000,
        commandTimeout: 2_000,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
      });
    }
  }

  async onModuleInit() {
    if (this.redis?.status === 'wait') await this.redis.connect();
  }

  async issueGoogleNonce() {
    const redis = this.requireRedis();
    const nonce = randomBytes(32).toString('base64url');
    const key = this.nonceKey(nonce);
    const saved = await redis.set(
      key,
      '1',
      'EX',
      GOOGLE_NONCE_TTL_SECONDS,
      'NX',
    );
    if (!saved)
      throw new ServiceUnavailableException(
        'Could not create a Google sign-in challenge.',
      );
    return nonce;
  }

  async consumeGoogleNonce(nonce: string) {
    const deleted = await this.requireRedis().del(this.nonceKey(nonce));
    return deleted === 1;
  }

  async onModuleDestroy() {
    if (this.redis) await this.redis.quit().catch(() => undefined);
  }

  private nonceKey(nonce: string) {
    const digest = createHash('sha256').update(nonce).digest('hex');
    return `mobile-auth:google-nonce:${digest}`;
  }

  private requireRedis() {
    if (!this.redis)
      throw new ServiceUnavailableException(
        'Mobile sign-in requires the configured Redis service.',
      );
    return this.redis;
  }
}
