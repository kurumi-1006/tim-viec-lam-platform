import { Module } from '@nestjs/common';
import { validateEnvironment } from './config/validate-environment';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { RedisRateLimitModule } from './infrastructure/security/redis-rate-limit.module';
import { RedisThrottlerStorage } from './infrastructure/security/redis-throttler.storage';
import { AuthModule } from './modules/auth/auth.module';
import { ChatModule } from './modules/chat/chat.module';
import { ContractsModule } from './modules/contracts/contracts.module';
import { BillingModule } from './modules/billing/billing.module';
import { MarketplaceModule } from './modules/marketplace/marketplace.module';
import { PrismaModule } from './infrastructure/database/prisma.module';
import { ProfilesModule } from './modules/profiles/profiles.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { AppController } from './app.controller';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ApiResponseInterceptor } from './common/api-response.interceptor';
import { ApiExceptionFilter } from './common/api-exception.filter';
import { HiringModule } from './modules/hiring/hiring.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ApiMetricsService } from './common/api-metrics.service';
import { ApiMetricsInterceptor } from './common/api-metrics.interceptor';
import { AdminModule } from './modules/admin/admin.module';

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
    ContractsModule,
    BillingModule,
    ChatModule,
    ReviewsModule,
    HiringModule,
    AdminModule,
    PaymentsModule,
  ],
  controllers: [AppController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: ApiResponseInterceptor },
    ApiMetricsService,
    { provide: APP_INTERCEPTOR, useClass: ApiMetricsInterceptor },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class AppModule {}
