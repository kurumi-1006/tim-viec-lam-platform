import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { randomUUID } from 'node:crypto';
import { runWithApiSurface } from './common/api-surface-context';

export type ApiSurface = 'web' | 'mobile';

/** Shared HTTP hardening with an explicit entry point for each API surface. */
export async function bootstrapApi(surface: ApiSurface) {
  // Keep web and native clients on separate entry points, module graphs, and URL prefixes.
  if (process.env.API_SURFACE && process.env.API_SURFACE !== surface)
    throw new Error(`API_SURFACE does not match the ${surface} entry point.`);
  process.env.API_SURFACE = surface;
  const rootModule =
    surface === 'mobile'
      ? (await import('../mobile-api/src/mobile-app.module.js')).MobileAppModule
      : (await import('./app.module.js')).AppModule;
  const app = await NestFactory.create(
    rootModule,
    {
      bodyParser: true,
      rawBody: true,
    },
  );
  const config = app.get(ConfigService);
  app.setGlobalPrefix(surface === 'mobile' ? 'api/v1/mobile' : 'api/v1');
  app.use(
    (
      request: { headers: Record<string, unknown>; requestId?: string; url?: string },
      response: { setHeader: (key: string, value: string) => void },
      next: () => void,
    ) => {
      const suppliedId = request.headers['x-request-id'];
      request.requestId =
        typeof suppliedId === 'string' &&
        /^[a-zA-Z0-9._-]{1,100}$/.test(suppliedId)
          ? suppliedId
          : randomUUID();
      response.setHeader('x-request-id', request.requestId);
      const isMobileRoute = request.url?.startsWith('/api/v1/mobile/') ?? false;
      runWithApiSurface(surface === 'mobile' || isMobileRoute ? 'mobile' : 'web', next);
    },
  );
  app.use(helmet());
  if (surface === 'web') {
    app.enableCors({
      origin: config
        .get<string>('CORS_ORIGIN', 'http://localhost:3001')
        .split(',')
        .map((origin) => origin.trim()),
      credentials: true,
    });
  }
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  if (
    surface === 'web' &&
    config.get<string>('NODE_ENV') !== 'production' &&
    config.get<string>('API_DOCS_ENABLED', 'true') === 'true'
  ) {
    const swagger = new DocumentBuilder()
      .setTitle('Tìm Việc Làm Web API')
      .setDescription('Marketplace API dành cho web client')
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup(
      'docs',
      app,
      SwaggerModule.createDocument(app, swagger),
    );
  }
  await app.listen(config.get<number>('PORT', 3000), '0.0.0.0');
}
