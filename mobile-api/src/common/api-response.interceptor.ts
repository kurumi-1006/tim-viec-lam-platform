import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import type { Request } from 'express';

type RequestWithId = Request & { requestId?: string };

@Injectable()
export class ApiResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<RequestWithId>();
    const requestId = request.requestId ?? 'unknown';
    return next.handle().pipe(
      map((value: unknown) => {
        if (value instanceof StreamableFile) return value;
        if (
          value &&
          typeof value === 'object' &&
          'data' in value &&
          ('meta' in value || Object.keys(value).length === 1)
        ) {
          return { ...value, requestId };
        }
        if (
          value &&
          typeof value === 'object' &&
          'items' in value &&
          'page' in value &&
          'limit' in value &&
          'total' in value &&
          'pages' in value
        ) {
          const page = value;
          return {
            data: page.items,
            meta: {
              page: page.page,
              limit: page.limit,
              total: page.total,
              pages: page.pages,
            },
            requestId,
          };
        }
        return { data: value ?? null, requestId };
      }),
    );
  }
}
