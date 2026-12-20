import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

const messageForStatus = (status: number) => {
  switch (status) {
    case 400:
      return 'The request is invalid.';
    case 401:
      return 'Authentication is required or the credentials are invalid.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested resource was not found.';
    case 409:
      return 'The request conflicts with the current resource state.';
    case 422:
      return 'The request could not be processed.';
    case 429:
      return 'Too many requests. Please try again later.';
    case 503:
      return 'A required service is temporarily unavailable.';
    default:
      return status >= 500
        ? 'An unexpected server error occurred.'
        : 'The request failed.';
  }
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest<Request & { requestId?: string }>();
    const routePath = (
      request as unknown as {
        route?: { path?: unknown };
      }
    ).route?.path;
    const response = http.getResponse<Response>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionBody =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const validationDetails =
      exceptionBody &&
      typeof exceptionBody === 'object' &&
      'message' in exceptionBody &&
      Array.isArray(exceptionBody.message)
        ? exceptionBody.message
        : undefined;
    const dependencyDetails =
      exceptionBody &&
      typeof exceptionBody === 'object' &&
      'dependencies' in exceptionBody
        ? { dependencies: exceptionBody.dependencies }
        : undefined;
    const code = HttpStatus[status] ?? 'HTTP_ERROR';

    if (status >= 500) {
      this.logger.error(
        JSON.stringify({
          event: 'http.request.failed',
          requestId: request.requestId ?? 'unknown',
          method: request.method,
          route: typeof routePath === 'string' ? routePath : 'unmatched',
          status,
          code,
          errorType:
            exception instanceof Error ? exception.name : 'UnknownError',
        }),
      );
    }

    response.status(status).json({
      error: {
        code,
        message: messageForStatus(status),
        ...(validationDetails || dependencyDetails
          ? { details: validationDetails ?? dependencyDetails }
          : {}),
        requestId: request.requestId ?? 'unknown',
      },
    });
  }
}
