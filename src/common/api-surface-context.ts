import { AsyncLocalStorage } from 'node:async_hooks';

export type ApiSurface = 'web' | 'mobile';

const apiSurfaceStorage = new AsyncLocalStorage<ApiSurface>();

export function runWithApiSurface<T>(surface: ApiSurface, callback: () => T): T {
  return apiSurfaceStorage.run(surface, callback);
}

/** Uses request-local routing when web and mobile share one Node process. */
export function getApiSurface(): ApiSurface {
  return apiSurfaceStorage.getStore() ??
    (process.env.API_SURFACE === 'mobile' ? 'mobile' : 'web');
}

export function isMobileApiSurface() {
  return getApiSurface() === 'mobile';
}
