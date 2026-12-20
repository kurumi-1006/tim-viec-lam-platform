import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule } from '@nestjs/config';
import { AuthController } from './controllers/auth.controller';
import { AuthService } from './services/auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { AuthRepository } from './repositories/auth.repository';
import { AiCoreModule } from '../ai/ai-core.module';
import { AccountClosureProcessor } from './services/account-closure.processor';
import { MobileAuthChallengeStore } from './services/mobile-auth-challenge.store';
import { GoogleIdTokenVerifier } from './services/google-id-token-verifier';
import { MobileAuthSurfaceGuard } from './guards/mobile-auth-surface.guard';

@Module({
  imports: [ConfigModule, PassportModule, JwtModule.register({}), AiCoreModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthRepository,
    JwtStrategy,
    AccountClosureProcessor,
    MobileAuthChallengeStore,
    GoogleIdTokenVerifier,
    MobileAuthSurfaceGuard,
  ],
  exports: [AuthService],
})
export class AuthModule {}
