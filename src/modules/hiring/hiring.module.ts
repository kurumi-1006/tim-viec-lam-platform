import { Module } from '@nestjs/common';
import { PrismaModule } from '../../infrastructure/database/prisma.module';
import { HiringController } from './hiring.controller';
import { HiringService } from './hiring.service';
import { MobileAuthSurfaceGuard } from '../auth/guards/mobile-auth-surface.guard';

@Module({
  imports: [PrismaModule],
  controllers: [HiringController],
  providers: [HiringService, MobileAuthSurfaceGuard],
  exports: [HiringService],
})
export class HiringModule {}
