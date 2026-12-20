import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ThrottlerStorage } from '@nestjs/throttler';
import IORedis from 'ioredis';

const INCREMENT_SCRIPT = `
local now = tonumber(ARGV[1])
local ttl = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local blockDuration = tonumber(ARGV[4])
local hits = tonumber(redis.call('HGET', KEYS[1], 'hits') or '0')
local windowEndsAt = tonumber(redis.call('HGET', KEYS[1], 'windowEndsAt') or '0')
local blockedUntil = tonumber(redis.call('HGET', KEYS[1], 'blockedUntil') or '0')

if blockedUntil > now then
  return {hits, math.max(0, windowEndsAt - now), 1, blockedUntil - now}
end
if blockedUntil > 0 and blockedUntil <= now then
  hits = 0
  windowEndsAt = now + ttl
  blockedUntil = 0
end
if windowEndsAt <= now then
  hits = 0
  windowEndsAt = now + ttl
end

if blockDuration <= 0 and hits >= limit then
  redis.call('HSET', KEYS[1], 'hits', hits, 'windowEndsAt', windowEndsAt, 'blockedUntil', 0)
  redis.call('PEXPIRE', KEYS[1], math.max(1, windowEndsAt - now))
  return {hits + 1, math.max(0, windowEndsAt - now), 1, math.max(0, windowEndsAt - now)}
end

hits = hits + 1
if hits > limit then blockedUntil = now + blockDuration end
redis.call('HSET', KEYS[1], 'hits', hits, 'windowEndsAt', windowEndsAt, 'blockedUntil', blockedUntil)
redis.call('PEXPIRE', KEYS[1], math.max(1, math.max(windowEndsAt, blockedUntil) - now))
return {hits, math.max(0, windowEndsAt - now), hits > limit and 1 or 0, math.max(0, blockedUntil - now)}
`;

type ThrottlerStorageRecord = {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
};

type MemoryCounter = { hits: number; expiresAt: number; blockedUntil: number };

@Injectable()
export class RedisThrottlerStorage
  implements ThrottlerStorage, OnModuleInit, OnModuleDestroy
{
  private readonly redis?: IORedis;
  private readonly memory = new Map<string, MemoryCounter>();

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

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const id = `rate-limit:${throttlerName}:${key}`;
    if (!this.redis) return this.incrementMemory(id, ttl, limit, blockDuration);
    const result = (await this.redis.eval(
      INCREMENT_SCRIPT,
      1,
      id,
      String(Date.now()),
      String(ttl),
      String(limit),
      String(blockDuration),
    )) as Array<number | string>;
    return {
      totalHits: Number(result[0]),
      timeToExpire: Math.ceil(Number(result[1]) / 1000),
      isBlocked: Number(result[2]) === 1,
      timeToBlockExpire: Math.ceil(Number(result[3]) / 1000),
    };
  }

  async onModuleDestroy() {
    if (this.redis) await this.redis.quit().catch(() => undefined);
  }

  private incrementMemory(
    id: string,
    ttl: number,
    limit: number,
    blockDuration: number,
  ) {
    const now = Date.now();
    const current = this.memory.get(id);
    const record =
      !current || current.expiresAt <= now
        ? { hits: 0, expiresAt: now + ttl, blockedUntil: 0 }
        : current;
    if (record.blockedUntil > now) {
      return {
        totalHits: record.hits,
        timeToExpire: Math.ceil(Math.max(0, record.expiresAt - now) / 1000),
        isBlocked: true,
        timeToBlockExpire: Math.ceil((record.blockedUntil - now) / 1000),
      };
    }
    if (record.blockedUntil) {
      record.hits = 0;
      record.expiresAt = now + ttl;
      record.blockedUntil = 0;
    }
    if (blockDuration <= 0 && record.hits >= limit) {
      this.memory.set(id, record);
      return {
        totalHits: record.hits + 1,
        timeToExpire: Math.ceil((record.expiresAt - now) / 1000),
        isBlocked: true,
        timeToBlockExpire: Math.ceil((record.expiresAt - now) / 1000),
      };
    }
    record.hits += 1;
    if (record.hits > limit) record.blockedUntil = now + blockDuration;
    record.expiresAt = Math.max(record.expiresAt, record.blockedUntil);
    this.memory.set(id, record);
    return {
      totalHits: record.hits,
      timeToExpire: Math.ceil(Math.max(0, record.expiresAt - now) / 1000),
      isBlocked: record.hits > limit,
      timeToBlockExpire:
        record.blockedUntil > now
          ? Math.ceil((record.blockedUntil - now) / 1000)
          : 0,
    };
  }
}
