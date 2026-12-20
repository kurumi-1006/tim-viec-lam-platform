import { buildS3ClientOptions } from './s3-client';

describe('buildS3ClientOptions', () => {
  it('uses the AWS credential provider chain in production without static keys', () => {
    const options = buildS3ClientOptions({
      nodeEnv: 'production',
      region: 'ap-southeast-1',
    });

    expect(options.region).toBe('ap-southeast-1');
    expect(options.endpoint).toBeUndefined();
    expect(options.forcePathStyle).toBe(false);
    expect(options.credentials).toBeUndefined();
  });

  it('keeps local S3-compatible storage working without extra setup', () => {
    const options = buildS3ClientOptions({ nodeEnv: 'development' });

    expect(options.endpoint).toBe('http://localhost:9000');
    expect(options.forcePathStyle).toBe(true);
    expect(options.credentials).toEqual({
      accessKeyId: 'minioadmin',
      secretAccessKey: 'minioadmin',
    });
  });

  it('requires static S3 credentials to be supplied as a pair', () => {
    expect(() =>
      buildS3ClientOptions({
        nodeEnv: 'production',
        accessKeyId: 'only-half-a-credential',
      }),
    ).toThrow('S3_ACCESS_KEY and S3_SECRET_KEY must be configured together.');
  });
});
