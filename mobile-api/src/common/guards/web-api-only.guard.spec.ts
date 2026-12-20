import { NotFoundException } from '@nestjs/common';
import { WebApiOnlyGuard } from './web-api-only.guard';

describe('WebApiOnlyGuard', () => {
  const previousSurface = process.env.API_SURFACE;
  const guard = new WebApiOnlyGuard();

  afterAll(() => {
    if (previousSurface === undefined) delete process.env.API_SURFACE;
    else process.env.API_SURFACE = previousSurface;
  });

  it('hides legacy feature routes from the mobile API', () => {
    process.env.API_SURFACE = 'mobile';
    expect(() => guard.canActivate()).toThrow(NotFoundException);
  });

  it.each(['web', undefined])(
    'keeps web API routes available for surface %s',
    (surface) => {
      if (surface === undefined) delete process.env.API_SURFACE;
      else process.env.API_SURFACE = surface;
      expect(guard.canActivate()).toBe(true);
    },
  );
});
