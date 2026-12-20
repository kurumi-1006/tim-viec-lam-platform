import { isMobileApiSurface } from '../../common/api-surface-context';
import {
  Body,
  Controller,
  Delete,
  NotFoundException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/common';
import type { AuthUser } from '../../common/common';
import {
  ApplyForJobDto,
  CreateReportDto,
  ScheduleInterviewDto,
  UpdateApplicationDto,
} from './hiring.dto';
import { HiringService } from './hiring.service';
import { MobileAuthSurfaceGuard } from '../auth/guards/mobile-auth-surface.guard';
import { WebApiOnlyGuard } from '../../common/guards/web-api-only.guard';

@Controller()
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
@ApiTags('hiring')
export class HiringController {
  constructor(private readonly hiring: HiringService) {}

  @Get('jobs/:jobId/interaction-eligibility')
  @UseGuards(AuthGuard('jwt'), MobileAuthSurfaceGuard)
  jobInteractionEligibility(
    @CurrentUser() user: AuthUser,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    // Preflight gives the UI a reason; submit below must still enforce eligibility again.
    return this.hiring.jobInteractionEligibility(user.sub, jobId);
  }

  @Post('jobs/:jobId/applications') apply(
    @CurrentUser() user: AuthUser,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body() dto: ApplyForJobDto,
  ) {
    // Derive applicant identity from the verified JWT, never from a client-supplied user id.
    return this.hiring.apply(user.sub, jobId, dto);
  }
  @Post('reports') report(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateReportDto,
  ) {
    return this.hiring.createReport(user.sub, dto);
  }
  @Get('applications/mine') mine(
    @CurrentUser() user: AuthUser,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    return this.hiring.mine(user.sub, positive(page, 1), positive(limit, 20));
  }
  @Get('jobs/:jobId/applications')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  forJob(
    @CurrentUser() user: AuthUser,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    return this.hiring.forJob(
      user.sub,
      jobId,
      positive(page, 1),
      Math.min(100, positive(limit, 20)),
      isMobileApiSurface(),
    );
  }
  @Patch('applications/:id/status') status(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateApplicationDto,
  ) {
    if (isMobileApiSurface() && dto.status !== 'WITHDRAWN') {
      throw new NotFoundException();
    }
    return this.hiring.updateStatus(user.sub, id, dto.status);
  }
  @Post('applications/:id/interviews')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  interview(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ScheduleInterviewDto,
  ) {
    return this.hiring.scheduleInterview(user.sub, id, dto);
  }
  @Post('jobs/:jobId/save') save(
    @CurrentUser() user: AuthUser,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.hiring.saveJob(
      user.sub,
      jobId,
      isMobileApiSurface(),
    );
  }
  @Get('jobs/:jobId/save')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  isSaved(
    @CurrentUser() user: AuthUser,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.hiring.isJobSaved(user.sub, jobId);
  }
  @Delete('jobs/:jobId/save') unsave(
    @CurrentUser() user: AuthUser,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.hiring.removeSavedJob(user.sub, jobId);
  }
}

function positive(value: string, fallback: number) {
  const result = Number(value);
  return Number.isInteger(result) && result > 0 ? result : fallback;
}
