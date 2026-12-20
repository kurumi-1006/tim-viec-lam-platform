import { isMobileApiSurface } from '../../../../../src/common/api-surface-context';
import {
  Body,
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../../common/common';
import type { AuthUser } from '../../../common/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MarketplaceService } from '../services/marketplace.service';
import {
  CreateJobDto,
  JobSearchDto,
  JobSummaryQueryDto,
  SaveSearchDto,
  UpdateJobDto,
} from '../dto/marketplace.dto';
import {
  CreateProposalDto,
  ProposalQueryDto,
} from '../../proposals/dto/proposals.dto';
import { ProposalsService } from '../../proposals/services/proposals.service';
import { HiringService } from '../../hiring/hiring.service';
import { WebApiOnlyGuard } from '../../../common/guards/web-api-only.guard';
import { JobCategory } from '@prisma/client';

@Controller('jobs')
@ApiTags('jobs')
class JobsController {
  constructor(
    private service: MarketplaceService,
    private proposalsService: ProposalsService,
    private hiringService: HiringService,
  ) {}
  @Get()
  list(@Query() query: JobSearchDto) {
    if (isMobileApiSurface()) {
      // Keep these filters available to the web API, but outside the mobile API surface.
      delete query.companyType;
      delete query.responseBadge;
      // Treat category restriction as a server-side invariant; Android query params are not trusted.
      query.category = JobCategory.EMPLOYMENT;
    }
    return this.service.listJobs(query);
  }

  @Get('summary')
  summary(@Query() query: JobSummaryQueryDto) {
    return this.service.jobSummary(query.featuredLimit);
  }

  @Get('mine')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  @ApiBearerAuth()
  mine(
    @CurrentUser() user: AuthUser,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    return this.service.listMine(
      user.sub,
      Math.max(1, +page || 1),
      Math.max(1, +limit || 20),
    );
  }

  @Get('saved')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  saved(
    @CurrentUser() user: AuthUser,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    return this.hiringService.savedJobs(
      user.sub,
      positive(page, 1),
      Math.min(100, positive(limit, 20)),
      isMobileApiSurface(),
    );
  }

  @Get('saved-searches')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  @ApiBearerAuth()
  savedSearches(@CurrentUser() user: AuthUser) {
    return this.service.listSavedSearches(user.sub);
  }

  @Post('saved-searches')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  @ApiBearerAuth()
  saveSearch(@CurrentUser() user: AuthUser, @Body() dto: SaveSearchDto) {
    if (
      isMobileApiSurface() &&
      dto.category === JobCategory.FREELANCE
    )
      throw new BadRequestException(
        'Mobile supports employment saved searches only.',
      );
    if (isMobileApiSurface())
      dto.category = JobCategory.EMPLOYMENT;
    return this.service.saveSearch(user.sub, dto);
  }

  @Get(':id') get(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getJob(id);
  }
  @Post() @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard) @ApiBearerAuth() create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateJobDto,
  ) {
    return this.service.createJob(user.sub, dto);
  }

  @Patch(':id')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  @ApiBearerAuth()
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateJobDto,
  ) {
    return this.service.updateJob(user.sub, id, dto);
  }

  @Post(':id/publish')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  @ApiBearerAuth()
  publish(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.publish(user.sub, id);
  }

  @Post(':id/pause')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  @ApiBearerAuth()
  pause(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.pause(user.sub, id);
  }

  @Post(':id/resume')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  @ApiBearerAuth()
  resume(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.resume(user.sub, id);
  }

  @Post(':id/cancel')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  @ApiBearerAuth()
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.cancel(user.sub, id);
  }
  @Post(':id/proposals')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  @ApiBearerAuth()
  apply(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateProposalDto,
  ) {
    return this.proposalsService.submitProposal(user.sub, id, dto);
  }
  @Get(':id/proposals')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  @ApiBearerAuth()
  proposals(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ProposalQueryDto,
  ) {
    return this.proposalsService.listForJob(
      user.sub,
      id,
      query.page,
      query.limit,
    );
  }
}

export { JobsController };

function positive(value: string, fallback: number) {
  const result = Number(value);
  return Number.isInteger(result) && result > 0 ? result : fallback;
}
