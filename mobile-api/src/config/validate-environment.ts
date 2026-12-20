export function validateEnvironment(environment: Record<string, unknown>) {
  if (environment.NODE_ENV !== 'production') return environment;
  const required = [
    'DATABASE_URL',
    'REDIS_URL',
    'JWT_ACCESS_SECRET',
    'METRICS_TOKEN',
    'S3_BUCKET',
    'SMTP_HOST',
    'SMTP_PORT',
    'MAIL_FROM',
  ];
  const apiSurface =
    typeof environment.API_SURFACE === 'string'
      ? environment.API_SURFACE
      : 'web';
  if (apiSurface !== 'web' && apiSurface !== 'mobile')
    throw new Error('API_SURFACE must be either web or mobile.');
  if (
    apiSurface === 'web' &&
    (typeof environment.AUTH_BRIDGE_SECRET !== 'string' ||
      !environment.AUTH_BRIDGE_SECRET)
  ) {
    required.push('AUTH_BRIDGE_SECRET');
  }
  const missing = required.filter(
    (key) => typeof environment[key] !== 'string' || !environment[key],
  );
  if (missing.length)
    throw new Error(
      `Missing required production configuration: ${missing.join(', ')}`,
    );
  const hasS3AccessKey = Boolean(
    typeof environment.S3_ACCESS_KEY === 'string' &&
    environment.S3_ACCESS_KEY.trim(),
  );
  const hasS3SecretKey = Boolean(
    typeof environment.S3_SECRET_KEY === 'string' &&
    environment.S3_SECRET_KEY.trim(),
  );
  if (hasS3AccessKey !== hasS3SecretKey)
    throw new Error(
      'S3_ACCESS_KEY and S3_SECRET_KEY must be configured together.',
    );
  const hasSmtpUser = Boolean(
    typeof environment.SMTP_USER === 'string' && environment.SMTP_USER.trim(),
  );
  const hasSmtpPassword = Boolean(
    typeof environment.SMTP_PASSWORD === 'string' &&
    environment.SMTP_PASSWORD.trim(),
  );
  if (hasSmtpUser !== hasSmtpPassword)
    throw new Error('SMTP_USER and SMTP_PASSWORD must be configured together.');
  const localMailpit =
    environment.SMTP_HOST === 'mailpit' &&
    [
      environment.APP_URL,
      environment.WEB_URL,
      ...(typeof environment.CORS_ORIGIN === 'string'
        ? environment.CORS_ORIGIN.split(',')
        : []),
    ].every(isLoopbackUrl);
  if (
    (!localMailpit && environment.SMTP_HOST === 'mailpit') ||
    (!localMailpit &&
      String(environment.MAIL_FROM).includes('@timvieclam.local'))
  ) {
    throw new Error(
      'Production email OTP must use a real SMTP host and sender address.',
    );
  }
  if (environment.LOCAL_DEMO_AUTH_ENABLED === 'true') {
    if (environment.NODE_ENV === 'production')
      throw new Error('LOCAL_DEMO_AUTH_ENABLED must be false in production.');
    const token = environment.LOCAL_DEMO_AUTH_TOKEN;
    if (typeof token !== 'string' || token.length < 32)
      throw new Error(
        'LOCAL_DEMO_AUTH_TOKEN must contain at least 32 characters.',
      );
    const origins = [
      environment.APP_URL,
      environment.WEB_URL,
      ...(typeof environment.CORS_ORIGIN === 'string'
        ? environment.CORS_ORIGIN.split(',')
        : []),
    ];
    if (origins.some((origin) => !isLoopbackUrl(origin)))
      throw new Error(
        'Local demo authentication can only be enabled for loopback URLs.',
      );
  }
  for (const key of [
    'JWT_ACCESS_SECRET',
    ...(apiSurface === 'mobile' ? [] : ['AUTH_BRIDGE_SECRET']),
    'METRICS_TOKEN',
  ]) {
    if (String(environment[key]).length < 32)
      throw new Error(
        `${key} must contain at least 32 characters in production.`,
      );
  }
  if (environment.DEMO_TOP_UP_ENABLED === 'true')
    throw new Error('DEMO_TOP_UP_ENABLED must be false in production.');
  const stripeKey = environment.STRIPE_SECRET_KEY;
  if (
    stripeKey &&
    (typeof stripeKey !== 'string' || !stripeKey.startsWith('sk_test_'))
  ) {
    throw new Error(
      'Only a Stripe sandbox secret key is accepted by this application.',
    );
  }
  return environment;
}

function isLoopbackUrl(value: unknown) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return (
      ['http:', 'https:'].includes(url.protocol) &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    );
  } catch {
    return false;
  }
}
