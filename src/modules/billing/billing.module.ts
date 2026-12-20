import { Module } from '@nestjs/common';
import { BillingController } from './controllers/billing.controller';
import { BillingService } from './services/billing.service';
import { BillingRepository } from './repositories/billing.repository';

@Module({
  controllers: [BillingController],
  providers: [BillingService, BillingRepository],
})
export class BillingModule {}
