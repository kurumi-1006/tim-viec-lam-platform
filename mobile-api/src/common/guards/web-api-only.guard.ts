import { isMobileApiSurface } from '../../../../src/common/api-surface-context';
import { CanActivate, Injectable, NotFoundException } from '@nestjs/common';

/** Hides operations that have no supported workflow in the Android app. */
@Injectable()
export class WebApiOnlyGuard implements CanActivate {
  canActivate(): boolean {
    if (isMobileApiSurface()) throw new NotFoundException();
    return true;
  }
}
