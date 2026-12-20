import {
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { CurrentUser } from '../../common/common';
import type { AuthUser } from '../../common/common';
import { PaymentsService, verifyStripeWebhook } from './payments.service';
import { WebApiOnlyGuard } from '../../common/guards/web-api-only.guard';

@Controller('payments')
@UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
@ApiBearerAuth()
@ApiTags('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}
  @Post('milestones/:id/checkout')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  checkout(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.payments.createMilestoneCheckout(user.sub, id, key);
  }
  @Get('mine') mine(@CurrentUser() user: AuthUser) {
    return this.payments.listMine(user.sub);
  }
}

@Controller('payments/stripe')
@UseGuards(WebApiOnlyGuard)
@ApiTags('payments')
export class StripeWebhookController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly config: ConfigService,
  ) {}
  @Post('webhook') async webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    const event = verifyStripeWebhook(this.config, request.rawBody, signature);
    return this.payments.handleStripeEvent(event);
  }
}
