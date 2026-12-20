import { StreamableFile } from '@nestjs/common';
import { of, lastValueFrom } from 'rxjs';
import { ApiResponseInterceptor } from './api-response.interceptor';

describe('ApiResponseInterceptor', () => {
  it('preserves binary stream responses instead of wrapping them in JSON', async () => {
    const file = new StreamableFile(Buffer.from('logo'));
    const interceptor = new ApiResponseInterceptor();
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ requestId: 'request-1' }) }),
    } as never;
    const handler = { handle: () => of(file) };

    await expect(
      lastValueFrom(interceptor.intercept(context, handler)),
    ).resolves.toBe(file);
  });
});
