import { Module } from '@nestjs/common';
import { JobsController } from './controllers/jobs.controller';
import { MarketplaceService } from './services/marketplace.service';
import { MarketplaceRepository } from './repositories/marketplace.repository';
import { ProposalsModule } from '../proposals/proposals.module';
import { HiringModule } from '../hiring/hiring.module';

@Module({
  imports: [ProposalsModule, HiringModule],
  controllers: [JobsController],
  providers: [MarketplaceService, MarketplaceRepository],
})
export class MarketplaceModule {}
