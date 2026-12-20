import { isMobileApiSurface } from '../../../../../src/common/api-surface-context';
import {
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { ProfilesService } from '../services/profiles.service';
import { WebApiOnlyGuard } from '../../../common/guards/web-api-only.guard';

@Controller('profiles')
@ApiTags('profiles')
export class PublicProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Get('freelancers/:id')
  @UseGuards(WebApiOnlyGuard)
  @ApiOperation({
    summary: 'Get a public freelancer profile without private account data.',
  })
  freelancer(@Param('id', ParseUUIDPipe) id: string) {
    return this.profiles.getPublicFreelancer(id);
  }

  @Get('companies')
  @ApiOperation({
    summary: 'List public companies that are verified or have open jobs.',
  })
  companies() {
    if (!isMobileApiSurface()) throw new NotFoundException();
    return this.profiles.listPublicCompanies();
  }

  @Get('companies/:identifier')
  @ApiOperation({
    summary: 'Get a public employer profile and its open opportunities.',
  })
  company(@Param('identifier') identifier: string) {
    return this.profiles.getPublicCompany(identifier);
  }

  @Get('companies/logo/:scope/:id/:filename')
  @ApiOperation({ summary: 'Get the current public company logo.' })
  @ApiProduces('image/png', 'image/jpeg', 'image/webp')
  @Header('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600')
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  @Header('X-Content-Type-Options', 'nosniff')
  async companyLogo(
    @Param('scope') scope: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('filename') filename: string,
  ) {
    const logo = await this.profiles.getCompanyLogo(scope, id, filename);
    return new StreamableFile(logo.buffer, {
      type: logo.contentType,
      disposition: 'inline',
      length: logo.buffer.length,
    });
  }

  @Get('avatars/:id/:filename')
  @ApiOperation({ summary: 'Get the current public profile photo.' })
  @ApiProduces('image/png', 'image/jpeg', 'image/webp')
  @Header('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600')
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  @Header('X-Content-Type-Options', 'nosniff')
  async userAvatar(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('filename') filename: string,
  ) {
    const image = await this.profiles.getUserAvatar(id, filename);
    return new StreamableFile(image.buffer, {
      type: image.contentType,
      disposition: 'inline',
      length: image.buffer.length,
    });
  }
}
