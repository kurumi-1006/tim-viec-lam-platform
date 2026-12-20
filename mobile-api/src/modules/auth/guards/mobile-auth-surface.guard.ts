import { CanActivate, Injectable, NotFoundException } from '@nestjs/common';
import { isMobileApiSurface } from '../../../../../src/common/api-surface-context';

@Injectable()
export class MobileAuthSurfaceGuard implements CanActivate {
  canActivate() {
    if (isMobileApiSurface()) return true;
    throw new NotFoundException();
  }
}
