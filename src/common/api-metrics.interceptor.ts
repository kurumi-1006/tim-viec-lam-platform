import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { HttpException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { tap } from 'rxjs';
import { ApiMetricsService } from './api-metrics.service';

type RouteMetadata = { route?: { path?: unknown } };

@Injectable()
export class ApiMetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: ApiMetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    if (context.getType() !== 'http') return next.handle();
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const started = process.hrtime.bigint();
    const record = (status: number) => {
      const routePath = (request as unknown as RouteMetadata).route?.path;
      const route =
        typeof routePath === 'string'
          ? `${request.baseUrl ?? ''}${routePath}`
          : 'unmatched';
      const seconds = Number(process.hrtime.bigint() - started) / 1_000_000_000;
      this.metrics.observe(request.method, route, status, seconds);
    };

    return next.handle().pipe(
      tap({
        next: () => record(response.statusCode),
        error: (error: unknown) =>
          record(error instanceof HttpException ? error.getStatus() : 500),
      }),
    );
  }
}
