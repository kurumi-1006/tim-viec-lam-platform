import { isMobileApiSurface } from '../../../../../src/common/api-surface-context';
import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AccountMode, AccountStatus } from '@prisma/client';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { MailService } from '../../../infrastructure/mail/mail.service';
import { AuthRepository } from '../repositories/auth.repository';
import type { OAuthExchangeDto, SendSignInOtpEmailDto } from '../dto/auth.dto';
import { MobileAuthChallengeStore } from './mobile-auth-challenge.store';
import { GoogleIdTokenVerifier } from './google-id-token-verifier';

@Injectable()
export class AuthService {
  constructor(
    private readonly auth: AuthRepository,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
    private readonly challenges: MobileAuthChallengeStore,
    private readonly googleTokens: GoogleIdTokenVerifier,
  ) {}

  async createMobileGoogleNonce() {
    return { nonce: await this.challenges.issueGoogleNonce() };
  }

  async verifyMobileGoogleIdToken(idToken: string, nonce: string) {
    const identity = await this.googleTokens.verify(idToken, nonce);
    if (!(await this.challenges.consumeGoogleNonce(nonce)))
      throw new UnauthorizedException(
        'Google sign-in challenge is expired or already used.',
      );
    const user = await this.auth.findOrCreateOAuthUser(identity);
    if (user.accountStatus !== AccountStatus.ACTIVE)
      throw new UnauthorizedException('This account is unavailable.');
    return this.mobileAuthResult(user);
  }

  async sendSignInOtpEmail(dto: SendSignInOtpEmailDto, bridgeSecret?: string) {
    const expectedSecret = this.config.get<string>('AUTH_BRIDGE_SECRET');
    if (!expectedSecret || expectedSecret.length < 32) {
      throw new ServiceUnavailableException(
        'Sign-in email delivery is not configured.',
      );
    }
    if (!bridgeSecret || !secretsMatch(bridgeSecret, expectedSecret)) {
      throw new UnauthorizedException();
    }

    await this.mail.sendSignInOtp(dto.email.trim().toLowerCase(), dto.otp);
    return { sent: true };
  }

  async exchangeOAuthIdentity(dto: OAuthExchangeDto, bridgeSecret?: string) {
    const expectedSecret = this.config.get<string>('AUTH_BRIDGE_SECRET');
    if (!expectedSecret || expectedSecret.length < 32) {
      throw new ServiceUnavailableException(
        'Verified identity exchange is not configured.',
      );
    }
    if (!bridgeSecret || !secretsMatch(bridgeSecret, expectedSecret)) {
      throw new UnauthorizedException();
    }

    const user = await this.auth.findOrCreateOAuthUser({
      email: dto.email.trim().toLowerCase(),
      displayName: dto.displayName.trim(),
    });
    if (user.accountStatus !== AccountStatus.ACTIVE)
      throw new UnauthorizedException('This account is unavailable.');
    if (!user.emailVerifiedAt)
      throw new UnauthorizedException(
        'The identity provider email is not verified.',
      );
    const tokens = await this.issueTokens(user);
    return {
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        emailVerified: true,
        activeMode: user.activeMode,
      },
      ...tokens,
    };
  }

  async localDemoSignIn(token?: string) {
    if (
      this.config.get<string>('NODE_ENV') === 'production' ||
      this.config.get<string>('LOCAL_DEMO_AUTH_ENABLED') !== 'true' ||
      !isLoopbackUrl(this.config.get<string>('APP_URL')) ||
      !isLoopbackUrl(this.config.get<string>('WEB_URL'))
    ) {
      throw new NotFoundException();
    }
    const expectedToken = this.config.get<string>('LOCAL_DEMO_AUTH_TOKEN');
    if (!expectedToken || expectedToken.length < 32) {
      throw new ServiceUnavailableException(
        'Local demo sign-in is not configured.',
      );
    }
    if (!token || !secretsMatch(token, expectedToken))
      throw new UnauthorizedException();

    const user = await this.auth.findUserByEmail('client@timvieclam.local');
    if (
      !user ||
      user.accountStatus !== AccountStatus.ACTIVE ||
      !user.emailVerifiedAt ||
      user.isAdmin
    ) {
      throw new ServiceUnavailableException(
        'The seeded local demo account is not available.',
      );
    }
    return {
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        emailVerified: true,
        activeMode: user.activeMode,
      },
      ...(await this.issueTokens(user)),
    };
  }

  /** Issues a normal application session for the seeded candidate, only on a local mobile API. */
  async localMobileDemoSignIn(token?: string) {
    if (
      this.config.get<string>('NODE_ENV') === 'production' ||
      !isMobileApiSurface() ||
      this.config.get<string>('LOCAL_DEMO_AUTH_ENABLED') !== 'true' ||
      !isLoopbackUrl(this.config.get<string>('APP_URL')) ||
      !isLoopbackUrl(this.config.get<string>('WEB_URL'))
    ) {
      throw new NotFoundException();
    }
    const expectedToken = this.config.get<string>('LOCAL_DEMO_AUTH_TOKEN');
    if (!expectedToken || expectedToken.length < 32) {
      throw new ServiceUnavailableException(
        'Local demo sign-in is not configured.',
      );
    }
    if (!token || !secretsMatch(token, expectedToken))
      throw new UnauthorizedException();

    const user = await this.auth.findUserByEmail('candidate01@timvieclam.local');
    if (
      !user ||
      user.accountStatus !== AccountStatus.ACTIVE ||
      !user.emailVerifiedAt ||
      user.isAdmin ||
      user.activeMode !== AccountMode.FREELANCER
    ) {
      throw new ServiceUnavailableException(
        'The seeded local candidate account is not available.',
      );
    }
    return this.mobileAuthResult(user);
  }

  async refresh(token: string) {
    const record = await this.auth.findRefreshToken(digest(token));
    if (
      !record ||
      record.user.accountStatus !== AccountStatus.ACTIVE ||
      !record.user.emailVerifiedAt
    ) {
      throw new UnauthorizedException(
        'The refresh token is invalid or expired.',
      );
    }
    const refreshToken = randomBytes(48).toString('base64url');
    const session = await this.auth.rotateSession(
      record.id,
      record.userId,
      digest(refreshToken),
      new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    );
    if (!session)
      throw new UnauthorizedException(
        'The refresh token has already been used.',
      );
    return {
      user: {
        id: record.user.id,
        email: record.user.email,
        activeMode: record.user.activeMode,
      },
      ...(await this.createAccessToken(record.user, refreshToken, session.id)),
    };
  }

  async setMode(userId: string, mode: AccountMode) {
    const user = await this.auth.setMode(userId, mode);
    return { activeMode: user.activeMode };
  }

  async logout(userId: string, sessionId?: string) {
    if (!sessionId) throw new UnauthorizedException();
    const result = await this.auth.revokeSession(userId, sessionId);
    if (!result.count)
      throw new ConflictException('This session is already revoked.');
    return { loggedOut: true };
  }

  async logoutAll(userId: string) {
    const result = await this.auth.revokeAllSessions(userId);
    return { revokedSessions: result.count };
  }

  async sessions(userId: string, currentSessionId?: string) {
    const sessions = await this.auth.listSessions(userId);
    return {
      items: sessions.map((session) => ({
        ...session,
        current: session.id === currentSessionId,
      })),
    };
  }

  async revokeSession(userId: string, sessionId: string) {
    const result = await this.auth.revokeSession(userId, sessionId);
    if (!result.count)
      throw new ConflictException(
        'The session does not exist or is already revoked.',
      );
    return { revoked: true };
  }

  async closeAccount(userId: string) {
    const result = await this.auth.requestAccountClosure(userId);
    if (result.status === 'ACTIVE_CONTRACTS') {
      throw new ConflictException(
        'Complete or cancel active contracts before closing the account.',
      );
    }
    if (result.status !== 'CLOSING')
      throw new ConflictException('This account cannot be closed.');
    return { status: 'CLOSING', requestId: result.requestId };
  }

  private async issueTokens(user: {
    id: string;
    email: string;
    activeMode: AccountMode;
  }) {
    const refreshToken = randomBytes(48).toString('base64url');
    const session = await this.auth.createSession(
      user.id,
      digest(refreshToken),
      new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    );
    if (!session)
      throw new UnauthorizedException('This account is unavailable.');
    return this.createAccessToken(user, refreshToken, session.id);
  }

  private async mobileAuthResult(user: {
    id: string;
    email: string;
    displayName: string;
    activeMode: AccountMode;
  }) {
    return {
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        emailVerified: true,
        activeMode: user.activeMode,
      },
      ...(await this.issueTokens(user)),
    };
  }

  private async createAccessToken(
    user: { id: string; email: string; activeMode: AccountMode },
    refreshToken: string,
    sessionId: string,
  ) {
    const expiresIn = this.config.get<string>('JWT_ACCESS_TTL', '15m');
    const accessToken = await this.jwt.signAsync(
      {
        sub: user.id,
        email: user.email,
        mode: user.activeMode,
        sid: sessionId,
      },
      {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: expiresIn as never,
      },
    );
    return { accessToken, refreshToken, tokenType: 'Bearer', expiresIn };
  }
}

const digest = (token: string) =>
  createHash('sha256').update(token).digest('hex');

function secretsMatch(received: string, expected: string) {
  const receivedBytes = Buffer.from(received);
  const expectedBytes = Buffer.from(expected);
  return (
    receivedBytes.length === expectedBytes.length &&
    timingSafeEqual(receivedBytes, expectedBytes)
  );
}

function isLoopbackUrl(value?: string) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return (
      ['http:', 'https:'].includes(url.protocol) &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    );
  } catch {
    return false;
  }
}
