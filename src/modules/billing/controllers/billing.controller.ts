import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
  Headers,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../../common/common';
import type { AuthUser } from '../../../common/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { BillingService } from '../services/billing.service';
import { TopupDto } from '../dto/billing.dto';
import { WebApiOnlyGuard } from '../../../common/guards/web-api-only.guard';

@Controller()
@UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
@ApiBearerAuth()
@ApiTags('billing-wallet')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Post('milestones/:id/fund') fund(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.billing.fundMilestone(user.sub, id);
  }

  @Post('milestones/:id/refund') refund(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.billing.refundMilestone(user.sub, id);
  }

  @Post('milestones/:id/release') release(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.billing.releaseMilestone(user.sub, id);
  }

  @Post('time-entries/:id/approve') approveTime(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.billing.approveTimeEntry(user.sub, id);
  }

  @Post('time-entries/:id/reject') rejectTime(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.billing.rejectTimeEntry(user.sub, id);
  }

  @Get('wallet') wallet(@CurrentUser() user: AuthUser) {
    return this.billing.wallet(user.sub);
  }

  @Post('wallet/demo-top-up')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  topup(
    @CurrentUser() user: AuthUser,
    @Body() dto: TopupDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.billing.topup(user.sub, dto.amount, idempotencyKey);
  }
}
