import { isMobileApiSurface } from '../../../../../src/common/api-surface-context';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import type { Express } from 'express';
import { CurrentUser } from '../../../common/common';
import type { AuthUser } from '../../../common/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  PortfolioItemDto,
  ProfileDto,
  JobPreferencesDto,
  UpdatePortfolioItemDto,
  WorkExperienceDto,
  EducationDto,
  CredentialDto,
} from '../dto/profiles.dto';
import { ProfilesService } from '../services/profiles.service';
import { WebApiOnlyGuard } from '../../../common/guards/web-api-only.guard';

@Controller('profiles')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
@ApiTags('profiles')
class ProfilesController {
  constructor(private readonly service: ProfilesService) {}
  @Get('me') async me(@CurrentUser() user: AuthUser) {
    const profile = await this.service.getMyProfile(user.sub);
    // Do not expose wallet/freelance-only fields in the candidate mobile profile response.
    if (!isMobileApiSurface() || !profile?.freelancer)
      return profile;
    const {
      portfolio: _portfolio,
      hourlyRate: _hourlyRate,
      credentials: _credentials,
      jobPreferences: _jobPreferences,
      ...candidate
    } = profile.freelancer;
    const { wallet: _wallet, ...mobileProfile } = profile;
    return { ...mobileProfile, freelancer: candidate };
  }
  @Patch('freelancer') async updateFreelancer(
    @CurrentUser() user: AuthUser,
    @Body() dto: ProfileDto,
  ) {
    return this.service.updateFreelancer(user.sub, dto);
  }

  @Post('freelancer/experience')
  createWorkExperience(
    @CurrentUser() user: AuthUser,
    @Body() dto: WorkExperienceDto,
  ) {
    return this.service.createWorkExperience(user.sub, dto);
  }

  @Delete('freelancer/experience/:id')
  deleteWorkExperience(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.deleteWorkExperience(user.sub, id);
  }

  @Post('freelancer/education')
  createEducation(@CurrentUser() user: AuthUser, @Body() dto: EducationDto) {
    return this.service.createEducation(user.sub, dto);
  }

  @Delete('freelancer/education/:id')
  deleteEducation(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.deleteEducation(user.sub, id);
  }

  @Post('freelancer/credentials')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  createCredential(@CurrentUser() user: AuthUser, @Body() dto: CredentialDto) {
    return this.service.createCredential(user.sub, dto);
  }

  @Delete('freelancer/credentials/:id')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  deleteCredential(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.deleteCredential(user.sub, id);
  }
  @Patch('client')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  async updateClient(
    @CurrentUser() user: AuthUser,
    @Body() dto: ProfileDto,
  ) {
    return this.service.updateClient(user.sub, dto);
  }

  @Post('client/verification-request')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  @ApiOperation({
    summary:
      'Submit the caller company profile for manual verification review.',
  })
  requestClientVerification(@CurrentUser() user: AuthUser) {
    return this.service.requestClientVerification(user.sub);
  }

  @Post('client/logo')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  @ApiOperation({ summary: 'Upload or replace the caller company logo.' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }),
  )
  uploadCompanyLogo(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.service.uploadCompanyLogo(user.sub, file);
  }

  @Post('avatar')
  @ApiOperation({ summary: 'Upload or replace the caller profile photo.' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }),
  )
  uploadAvatar(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.service.uploadAvatar(user.sub, file);
  }

  @Get('freelancer/job-preferences')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  getJobPreferences(@CurrentUser() user: AuthUser) {
    return this.service.getJobPreferences(user.sub);
  }

  @Patch('freelancer/job-preferences')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  updateJobPreferences(
    @CurrentUser() user: AuthUser,
    @Body() dto: JobPreferencesDto,
  ) {
    return this.service.updateJobPreferences(user.sub, dto);
  }

  @Get('companies/following')
  listFollowedCompanies(@CurrentUser() user: AuthUser) {
    return this.service.listFollowedCompanies(user.sub);
  }

  @Post('companies/:scope/:companyId/follow')
  followCompany(
    @CurrentUser() user: AuthUser,
    @Param('scope') scope: string,
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ) {
    return this.service.followCompany(user.sub, scope, companyId);
  }

  @Delete('companies/:scope/:companyId/follow')
  unfollowCompany(
    @CurrentUser() user: AuthUser,
    @Param('scope') scope: string,
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ) {
    return this.service.unfollowCompany(user.sub, scope, companyId);
  }

  @Get('freelancer/portfolio')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  portfolio(@CurrentUser() user: AuthUser) {
    return this.service.listPortfolio(user.sub);
  }

  @Post('freelancer/portfolio')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  addPortfolio(@CurrentUser() user: AuthUser, @Body() dto: PortfolioItemDto) {
    return this.service.createPortfolio(user.sub, dto);
  }

  @Patch('freelancer/portfolio/:itemId')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  updatePortfolio(
    @CurrentUser() user: AuthUser,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: UpdatePortfolioItemDto,
  ) {
    return this.service.updatePortfolio(user.sub, itemId, dto);
  }

  @Delete('freelancer/portfolio/:itemId')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  deletePortfolio(
    @CurrentUser() user: AuthUser,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    return this.service.deletePortfolio(user.sub, itemId);
  }
}

export { ProfilesController };
