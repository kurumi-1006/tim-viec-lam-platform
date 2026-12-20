import { ConfigService } from '@nestjs/config';
import { S3Client } from '@aws-sdk/client-s3';

export type S3Environment = {
  nodeEnv?: string;
  endpoint?: string;
  region?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  forcePathStyle?: string;
};

export function buildS3ClientOptions(
  environment: S3Environment,
): NonNullable<ConstructorParameters<typeof S3Client>[0]> {
  const production = environment.nodeEnv === 'production';
  const endpoint =
    environment.endpoint?.trim() ||
    (production ? undefined : 'http://localhost:9000');
  let accessKeyId = environment.accessKeyId?.trim();
  let secretAccessKey = environment.secretAccessKey?.trim();

  if (!production && !accessKeyId && !secretAccessKey) {
    accessKeyId = 'minioadmin';
    secretAccessKey = 'minioadmin';
  }
  if (Boolean(accessKeyId) !== Boolean(secretAccessKey)) {
    throw new Error(
      'S3_ACCESS_KEY and S3_SECRET_KEY must be configured together.',
    );
  }

  return {
    ...(endpoint ? { endpoint } : {}),
    region: environment.region?.trim() || 'us-east-1',
    forcePathStyle:
      environment.forcePathStyle === undefined
        ? Boolean(endpoint)
        : environment.forcePathStyle === 'true',
    ...(accessKeyId && secretAccessKey
      ? { credentials: { accessKeyId, secretAccessKey } }
      : {}),
  };
}

export function createS3Client(config: ConfigService) {
  return new S3Client(
    buildS3ClientOptions({
      nodeEnv: config.get<string>('NODE_ENV'),
      endpoint: config.get<string>('S3_ENDPOINT'),
      region: config.get<string>('S3_REGION'),
      accessKeyId: config.get<string>('S3_ACCESS_KEY'),
      secretAccessKey: config.get<string>('S3_SECRET_KEY'),
      forcePathStyle: config.get<string>('S3_FORCE_PATH_STYLE'),
    }),
  );
}
