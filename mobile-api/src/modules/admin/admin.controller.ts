import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/common';
import type { AuthUser } from '../../common/common';
import {
  AdminCompanyStatusDto,
  AdminDateRangeDto,
  AdminJobFiltersDto,
  AdminListQueryDto,
  AdminReasonDto,
  CreateLearningPathDto,
  CreateLearningResourceDto,
  CreateOccupationDto,
  CreateSkillAliasDto,
  CreateSkillDto,
  ModerateJobDto,
  UpdateAdminAccountStatusDto,
  UpdateOccupationSkillsDto,
  UpdateAdminReportDto,
  UpdateLearningPathDto,
  UpdateLearningResourceDto,
  UpdateOccupationDto,
  UpdateSkillDto,
  VerifyCompanyDto,
} from './admin.dto';
import { AdminService } from './admin.service';

@Controller()
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
@ApiTags('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('admin/overview') overview(
    @CurrentUser() user: AuthUser,
    @Query() query: AdminDateRangeDto,
  ) {
    return this.admin.overview(user.sub, query);
  }

  @Get('admin/jobs') jobs(
    @CurrentUser() user: AuthUser,
    @Query() query: AdminJobFiltersDto,
  ) {
    return this.admin.jobs(user.sub, query);
  }

  @Get('admin/jobs/:id') job(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.admin.job(user.sub, id);
  }

  @Post('admin/jobs/:id/moderate') moderateJob(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ModerateJobDto,
  ) {
    return this.admin.moderateJob(user.sub, id, dto);
  }

  @Get('admin/users') users(
    @CurrentUser() user: AuthUser,
    @Query() query: AdminListQueryDto,
  ) {
    return this.admin.users(user.sub, query);
  }

  @Get('admin/users/:id') user(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.admin.user(user.sub, id);
  }

  @Patch('admin/users/:id/status') updateUserStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAdminAccountStatusDto,
  ) {
    return this.admin.updateUserStatus(user.sub, id, dto);
  }

  @Get('admin/companies') companies(
    @CurrentUser() user: AuthUser,
    @Query() query: AdminCompanyStatusDto,
  ) {
    return this.admin.companies(user.sub, query);
  }

  @Get('admin/companies/:id') company(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AdminCompanyStatusDto,
  ) {
    if (query.type !== 'ORGANIZATION' && query.type !== 'CLIENT_PROFILE')
      throw new BadRequestException('Invalid company type.');
    return this.admin.company(user.sub, id, query.type);
  }

  @Post('admin/companies/:id/verify') verifyCompany(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerifyCompanyDto,
  ) {
    return this.admin.verifyCompany(user.sub, id, dto);
  }

  @Get('admin/reports') reports(
    @CurrentUser() user: AuthUser,
    @Query() query: AdminListQueryDto,
  ) {
    return this.admin.reports(user.sub, query);
  }

  @Get('admin/reports/:id') report(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.admin.report(user.sub, id);
  }

  @Patch('admin/reports/:id') updateReport(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAdminReportDto,
  ) {
    return this.admin.updateReport(user.sub, id, dto);
  }

  @Get('admin/payments') payments(
    @CurrentUser() user: AuthUser,
    @Query() query: AdminListQueryDto,
  ) {
    return this.admin.payments(user.sub, query);
  }

  @Get('admin/ledger') ledger(
    @CurrentUser() user: AuthUser,
    @Query() query: AdminListQueryDto,
  ) {
    return this.admin.ledger(user.sub, query);
  }

  @Get('admin/audit-logs') auditLogs(
    @CurrentUser() user: AuthUser,
    @Query() query: AdminListQueryDto,
  ) {
    return this.admin.auditLogs(user.sub, query);
  }

  @Get('admin/account-closures') accountClosures(
    @CurrentUser() user: AuthUser,
    @Query() query: AdminListQueryDto,
  ) {
    return this.admin.accountClosures(user.sub, query);
  }

  @Get('admin/catalog/skills') skills(
    @CurrentUser() user: AuthUser,
    @Query() query: AdminListQueryDto,
  ) {
    return this.admin.skills(user.sub, query);
  }

  @Post('admin/catalog/skills') createSkill(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateSkillDto,
  ) {
    return this.admin.createSkill(user.sub, dto);
  }

  @Patch('admin/catalog/skills/:id') updateSkill(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSkillDto,
  ) {
    return this.admin.updateSkill(user.sub, id, dto);
  }

  @Post('admin/catalog/skills/:id/aliases') createSkillAlias(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateSkillAliasDto,
  ) {
    return this.admin.createSkillAlias(user.sub, id, dto);
  }

  @Delete('admin/catalog/skills/:id/aliases/:aliasId') deleteSkillAlias(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('aliasId', ParseUUIDPipe) aliasId: string,
    @Body() dto: AdminReasonDto,
  ) {
    return this.admin.deleteSkillAlias(user.sub, id, aliasId, dto);
  }

  @Get('admin/catalog/occupations') occupations(
    @CurrentUser() user: AuthUser,
    @Query() query: AdminListQueryDto,
  ) {
    return this.admin.occupations(user.sub, query);
  }

  @Post('admin/catalog/occupations') createOccupation(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateOccupationDto,
  ) {
    return this.admin.createOccupation(user.sub, dto);
  }

  @Patch('admin/catalog/occupations/:id') updateOccupation(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOccupationDto,
  ) {
    return this.admin.updateOccupation(user.sub, id, dto);
  }

  @Put('admin/catalog/occupations/:id/skills') updateOccupationSkills(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOccupationSkillsDto,
  ) {
    return this.admin.updateOccupationSkills(user.sub, id, dto);
  }

  @Get('admin/catalog/learning-paths') learningPaths(
    @CurrentUser() user: AuthUser,
    @Query() query: AdminListQueryDto,
  ) {
    return this.admin.learningPaths(user.sub, query);
  }

  @Post('admin/catalog/learning-paths') createLearningPath(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateLearningPathDto,
  ) {
    return this.admin.createLearningPath(user.sub, dto);
  }

  @Patch('admin/catalog/learning-paths/:id') updateLearningPath(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLearningPathDto,
  ) {
    return this.admin.updateLearningPath(user.sub, id, dto);
  }

  @Get('admin/catalog/resources') learningResources(
    @CurrentUser() user: AuthUser,
    @Query() query: AdminListQueryDto,
  ) {
    return this.admin.learningResources(user.sub, query);
  }

  @Post('admin/catalog/resources') createLearningResource(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateLearningResourceDto,
  ) {
    return this.admin.createLearningResource(user.sub, dto);
  }

  @Patch('admin/catalog/resources/:id') updateLearningResource(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLearningResourceDto,
  ) {
    return this.admin.updateLearningResource(user.sub, id, dto);
  }
}
