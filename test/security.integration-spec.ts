import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import IORedis from 'ioredis';
import { Server } from 'socket.io';
import { RedisThrottlerStorage } from '../src/infrastructure/security/redis-throttler.storage';

const redisUrl = process.env.REDIS_URL;
if (!redisUrl)
  throw new Error('REDIS_URL is required for the security integration test.');
const loadPackage = createRequire(__filename);
const socketRedisAdapter = loadPackage(
  '@socket.io/redis-adapter',
) as unknown as {
  createAdapter: (
    publisher: IORedis,
    subscriber: IORedis,
  ) => Parameters<Server['adapter']>[0];
};

describe('Redis integration: shared rate limits', () => {
  it('shares a caller budget across independent API storage instances', async () => {
    const config = { get: () => redisUrl } as unknown as ConfigService;
    const apiInstanceOne = new RedisThrottlerStorage(config);
    const apiInstanceTwo = new RedisThrottlerStorage(config);
    const key = `integration-${randomUUID()}`;

    try {
      await Promise.all([
        apiInstanceOne.onModuleInit(),
        apiInstanceTwo.onModuleInit(),
      ]);
      const first = await apiInstanceOne.increment(key, 60_000, 2, 0, 'test');
      const second = await apiInstanceTwo.increment(key, 60_000, 2, 0, 'test');
      const overLimit = await apiInstanceOne.increment(
        key,
        60_000,
        2,
        0,
        'test',
      );

      expect(first.isBlocked).toBe(false);
      expect(second.isBlocked).toBe(false);
      expect(overLimit.isBlocked).toBe(true);
    } finally {
      await Promise.all([
        apiInstanceOne.onModuleDestroy(),
        apiInstanceTwo.onModuleDestroy(),
      ]);
    }
  });
});

describe('Socket.IO Redis integration: replica event propagation', () => {
  it('delivers server events between independent Socket.IO replicas', async () => {
    const options = {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: 3_000,
    } as const;
    const publisherOne = new IORedis(redisUrl, options);
    const subscriberOne = new IORedis(redisUrl, options);
    const publisherTwo = new IORedis(redisUrl, options);
    const subscriberTwo = new IORedis(redisUrl, options);
    const firstReplica = new Server(0);
    const secondReplica = new Server(0);
    const firstListener = firstReplica as unknown as {
      on: (event: string, listener: (...args: unknown[]) => void) => void;
    };
    let timeout: ReturnType<typeof setTimeout> | undefined;

    try {
      await Promise.all([
        publisherOne.connect(),
        subscriberOne.connect(),
        publisherTwo.connect(),
        subscriberTwo.connect(),
      ]);
      firstReplica.adapter(
        socketRedisAdapter.createAdapter(publisherOne, subscriberOne),
      );
      secondReplica.adapter(
        socketRedisAdapter.createAdapter(publisherTwo, subscriberTwo),
      );
      const marker = randomUUID();
      const received = new Promise<string>((resolve, reject) => {
        timeout = setTimeout(
          () => reject(new Error('Socket.IO event did not reach the replica.')),
          3_000,
        );
        firstListener.on('integration:replica-probe', (...args) => {
          if (args[0] === marker) {
            if (timeout) clearTimeout(timeout);
            resolve(String(args[0]));
          }
        });
      });

      secondReplica.serverSideEmit('integration:replica-probe', marker);
      await expect(received).resolves.toBe(marker);
    } finally {
      if (timeout) clearTimeout(timeout);
      await Promise.all([
        firstReplica.close(),
        secondReplica.close(),
        publisherOne.quit().catch(() => undefined),
        subscriberOne.quit().catch(() => undefined),
        publisherTwo.quit().catch(() => undefined),
        subscriberTwo.quit().catch(() => undefined),
      ]);
    }
  });
});
