import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { RedisRateLimitModule } from './infrastructure/security/redis-rate-limit.module';
import { RedisThrottlerStorage } from './infrastructure/security/redis-throttler.storage';
import { PrismaModule } from './infrastructure/database/prisma.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AuthModule } from './modules/auth/auth.module';
import { ProfilesModule } from './modules/profiles/profiles.module';
import { MarketplaceModule } from './modules/marketplace/marketplace.module';
import { HiringModule } from './modules/hiring/hiring.module';
import { AiModule } from './modules/ai/ai.module';
import { AppController } from './app.controller';
import { ApiResponseInterceptor } from './common/api-response.interceptor';
import { ApiExceptionFilter } from './common/api-exception.filter';
import { ApiMetricsService } from './common/api-metrics.service';
import { ApiMetricsInterceptor } from './common/api-metrics.interceptor';
import { validateEnvironment } from './config/validate-environment';

/** Candidate Android API surface, mounted under /api/v1/mobile. */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    ThrottlerModule.forRootAsync({
      imports: [RedisRateLimitModule],
      inject: [RedisThrottlerStorage],
      useFactory: (storage: RedisThrottlerStorage) => ({
        throttlers: [{ ttl: 60_000, limit: 120 }],
        storage,
      }),
    }),
    PrismaModule,
    NotificationsModule,
    AuthModule,
    ProfilesModule,
    MarketplaceModule,
    HiringModule,
    AiModule,
  ],
  controllers: [AppController],
  providers: [
    // Apply throttling, response envelope, metrics, and exception formatting to every mobile route.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: ApiResponseInterceptor },
    ApiMetricsService,
    { provide: APP_INTERCEPTOR, useClass: ApiMetricsInterceptor },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class MobileAppModule {}
