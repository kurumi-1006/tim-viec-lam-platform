import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { AccountMode } from '@prisma/client';
import { AuthRepository } from '../repositories/auth.repository';

@Injectable()
class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly auth: AuthRepository,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (request: { headers?: { cookie?: string } }) =>
          cookieValue(request.headers?.cookie, 'timvieclam_access'),
      ]),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }
  async validate(payload: {
    sub: string;
    email: string;
    mode: AccountMode;
    sid?: string;
  }) {
    if (
      !payload.sid ||
      !(await this.auth.findActiveSession(payload.sid, payload.sub))
    ) {
      throw new UnauthorizedException();
    }
    return payload;
  }
}

export { JwtStrategy };

function cookieValue(header: string | undefined, name: string) {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return null;
}
