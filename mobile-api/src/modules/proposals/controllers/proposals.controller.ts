import {
  Body,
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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/common';
import type { AuthUser } from '../../../common/common';
import {
  CounterOfferDto,
  ProposalQueryDto,
  ProposalStatusDto,
} from '../dto/proposals.dto';
import { ProposalsService } from '../services/proposals.service';
import { WebApiOnlyGuard } from '../../../common/guards/web-api-only.guard';

@Controller('proposals')
@UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
@ApiBearerAuth()
@ApiTags('proposals')
export class ProposalsController {
  constructor(private readonly proposals: ProposalsService) {}

  @Get('mine')
  listMine(@CurrentUser() user: AuthUser, @Query() query: ProposalQueryDto) {
    return this.proposals.listMine(user.sub, query.page, query.limit);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.proposals.get(user.sub, id);
  }

  @Post(':id/counter-offers')
  counter(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CounterOfferDto,
  ) {
    return this.proposals.counter(user.sub, id, dto);
  }

  @Post(':id/accept')
  accept(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.proposals.accept(user.sub, id);
  }

  @Patch(':id/status')
  status(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProposalStatusDto,
  ) {
    return this.proposals.updateStatus(user.sub, id, dto.status);
  }
}
