import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../../common/common';
import type { AuthUser } from '../../../common/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ContractService } from '../services/contracts.service';
import {
  CancellationDto,
  CancellationResponseDto,
  CreateMilestoneDto,
  TimeEntryDto,
} from '../dto/contracts.dto';
import { WebApiOnlyGuard } from '../../../common/guards/web-api-only.guard';

@Controller()
@UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
@ApiBearerAuth()
@ApiTags('contracts')
class ContractsController {
  constructor(private service: ContractService) {}
  @Get('contracts') list(
    @CurrentUser() user: AuthUser,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    return this.service.list(
      user.sub,
      Math.max(1, +page || 1),
      Math.min(100, Math.max(1, +limit || 20)),
    );
  }
  @Post('contracts/:id/milestones') milestone(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateMilestoneDto,
  ) {
    return this.service.createMilestone(user.sub, id, dto);
  }
  @Post('milestones/:id/submit') submitMilestone(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.submitMilestone(user.sub, id);
  }
  @Post('contracts/:id/time-entries') timeEntry(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TimeEntryDto,
  ) {
    return this.service.submitTimeEntry(user.sub, id, dto);
  }
  @Post('contracts/:id/complete') complete(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.complete(user.sub, id);
  }

  @Post('contracts/:id/cancellation-requests') requestCancellation(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancellationDto,
  ) {
    return this.service.requestCancellation(user.sub, id, dto);
  }

  @Post('cancellation-requests/:requestId/respond') respondCancellation(
    @CurrentUser() user: AuthUser,
    @Param('requestId', ParseUUIDPipe) id: string,
    @Body() dto: CancellationResponseDto,
  ) {
    return this.service.respondCancellation(user.sub, id, dto.accept);
  }
}

export { ContractsController };
