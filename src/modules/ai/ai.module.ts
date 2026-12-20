import { Module } from '@nestjs/common';
import { AiController } from './controllers/ai.controller';
import { AiCoreModule } from './ai-core.module';

@Module({
  imports: [AiCoreModule],
  controllers: [AiController],
  exports: [AiCoreModule],
})
export class AiModule {}
