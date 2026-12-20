import { Module } from '@nestjs/common';
import { ContractsController } from './controllers/contracts.controller';
import { ContractService } from './services/contracts.service';
import { ContractsRepository } from './repositories/contracts.repository';

@Module({
  controllers: [ContractsController],
  providers: [ContractService, ContractsRepository],
})
export class ContractsModule {}
