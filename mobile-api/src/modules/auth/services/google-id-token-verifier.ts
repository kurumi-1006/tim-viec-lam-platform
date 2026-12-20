import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';

export type VerifiedGoogleIdentity = { email: string; displayName: string };

@Injectable()
export class GoogleIdTokenVerifier {
  private readonly client = new OAuth2Client();

  constructor(private readonly config: ConfigService) {}

  async verify(
    idToken: string,
    expectedNonce: string,
  ): Promise<VerifiedGoogleIdentity> {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID')?.trim();
    if (!clientId)
      throw new ServiceUnavailableException(
        'Google sign-in is not configured on the mobile backend.',
      );

    let payload;
    try {
      const ticket = await this.client.verifyIdToken({
        idToken,
        audience: clientId,
      });
      payload = ticket.getPayload();
    } catch {
      throw new UnauthorizedException('Google sign-in could not be verified.');
    }

    if (
      !payload?.email ||
      payload.email_verified !== true ||
      typeof payload.nonce !== 'string' ||
      !safeEqual(payload.nonce, expectedNonce)
    ) {
      throw new UnauthorizedException('Google sign-in could not be verified.');
    }

    const email = payload.email.trim().toLowerCase();
    const name = payload.name?.trim();
    const displayName = name || email.split('@')[0] || 'Google user';
    return { email, displayName };
  }
}

function safeEqual(left: string, right: string) {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return (
    leftBytes.length === rightBytes.length &&
    timingSafeEqual(leftBytes, rightBytes)
  );
}
