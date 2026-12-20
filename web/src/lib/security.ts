const localAuthUrl = 'http://localhost:3001';

function isLoopbackHost(hostname: string) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
}

function isSecureOrLocalUrl(url: URL) {
  return (
    url.protocol === 'https:' ||
    (url.protocol === 'http:' && isLoopbackHost(url.hostname))
  );
}

export function getBetterAuthBaseUrl() {
  const configuredUrl = process.env.BETTER_AUTH_URL;
  if (!configuredUrl && process.env.NODE_ENV === 'production') {
    throw new Error('BETTER_AUTH_URL must be configured in production.');
  }
  const value = configuredUrl ?? localAuthUrl;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error('BETTER_AUTH_URL must be a valid absolute URL.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error('BETTER_AUTH_URL must use HTTP(S) and cannot contain credentials.');
  }
  if (!isSecureOrLocalUrl(parsed)) {
    throw new Error('BETTER_AUTH_URL must use HTTPS in production.');
  }
  return value;
}

export function getTrustedOrigins(baseUrl = getBetterAuthBaseUrl()) {
  const configuredOrigins = process.env.BETTER_AUTH_TRUSTED_ORIGINS
    ?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean) ?? [];
  const origins = new Set<string>();

  for (const value of [baseUrl, ...configuredOrigins]) {
    try {
      const parsed = new URL(value);
      if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
        throw new Error('Invalid origin protocol or credentials.');
      }
      if (!isSecureOrLocalUrl(parsed)) {
        throw new Error('Production trusted origins must use HTTPS.');
      }
      origins.add(parsed.origin);
    } catch {
      throw new Error(`Invalid trusted authentication origin: ${value}`);
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    origins.add(localAuthUrl);
    origins.add('http://127.0.0.1:3001');
  }

  return [...origins];
}

export function hasTrustedOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin || origin === 'null') return false;

  try {
    const parsed = new URL(origin);
    return parsed.origin === origin && getTrustedOrigins().includes(origin);
  } catch {
    return false;
  }
}
