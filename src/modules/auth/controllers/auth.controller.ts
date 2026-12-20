import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthService } from '../services/auth.service';
import { MobileAuthSurfaceGuard } from '../guards/mobile-auth-surface.guard';
import { CurrentUser } from '../../../common/common';
import type { AuthUser } from '../../../common/common';
import { WebApiOnlyGuard } from '../../../common/guards/web-api-only.guard';
import {
  ModeDto,
  MobileGoogleVerifyDto,
  OAuthExchangeDto,
  RefreshDto,
  SendSignInOtpEmailDto,
} from '../dto/auth.dto';

@Controller('auth')
@ApiTags('auth')
class AuthController {
  constructor(private auth: AuthService) {}
  @Post('oauth/exchange')
  @UseGuards(WebApiOnlyGuard)
  exchangeOAuthIdentity(
    @Body() dto: OAuthExchangeDto,
    @Headers('x-auth-bridge-secret') bridgeSecret?: string,
  ) {
    return this.auth.exchangeOAuthIdentity(dto, bridgeSecret);
  }

  @Post('email-otp/send')
  @UseGuards(WebApiOnlyGuard)
  sendSignInOtpEmail(
    @Body() dto: SendSignInOtpEmailDto,
    @Headers('x-auth-bridge-secret') bridgeSecret?: string,
  ) {
    return this.auth.sendSignInOtpEmail(dto, bridgeSecret);
  }

  @Get('mobile/google/nonce')
  @UseGuards(MobileAuthSurfaceGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  mobileGoogleNonce() {
    return this.auth.createMobileGoogleNonce();
  }

  @Post('mobile/google/verify')
  @UseGuards(MobileAuthSurfaceGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  verifyMobileGoogle(@Body() dto: MobileGoogleVerifyDto) {
    return this.auth.verifyMobileGoogleIdToken(dto.idToken, dto.nonce);
  }

  @Post('mobile/local-demo')
  @UseGuards(MobileAuthSurfaceGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  mobileLocalDemoSignIn(@Headers('x-local-demo-token') token?: string) {
    return this.auth.localMobileDemoSignIn(token);
  }

  @Post('local-demo')
  @UseGuards(WebApiOnlyGuard)
  localDemoSignIn(@Headers('x-local-demo-token') token?: string) {
    return this.auth.localDemoSignIn(token);
  }
  @Post('refresh') refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }
  @Post('mode')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  @ApiBearerAuth()
  mode(@Body() dto: ModeDto, @CurrentUser() user: AuthUser) {
    return this.auth.setMode(user.sub, dto.mode);
  }

  @Post('logout')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  logout(@CurrentUser() user: AuthUser) {
    return this.auth.logout(user.sub, user.sid);
  }

  @Post('logout-all')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  logoutAll(@CurrentUser() user: AuthUser) {
    return this.auth.logoutAll(user.sub);
  }

  @Get('sessions')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  sessions(@CurrentUser() user: AuthUser) {
    return this.auth.sessions(user.sub, user.sid);
  }

  @Delete('sessions/:id')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  revokeSession(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.auth.revokeSession(user.sub, id);
  }

  @Delete('account')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  closeAccount(@CurrentUser() user: AuthUser) {
    return this.auth.closeAccount(user.sub);
  }
}

export { AuthController };
