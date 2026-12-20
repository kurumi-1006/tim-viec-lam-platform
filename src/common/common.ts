import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

export type AuthUser = {
  sub: string;
  email: string;
  mode: 'FREELANCER' | 'CLIENT';
  sid?: string;
};
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx
      .switchToHttp()
      .getRequest<Request & { user?: AuthUser }>();
    if (!request.user) throw new UnauthorizedException();
    return request.user;
  },
);
