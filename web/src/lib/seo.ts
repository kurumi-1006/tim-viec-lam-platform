export function getSiteUrl() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return new URL(configured);
  return process.env.NODE_ENV === 'production' ? undefined : new URL('http://localhost:3001');
}

export function localizedPath(locale: string, path: string) {
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${locale === 'vi' ? '' : `/${locale}`}${suffix === '/' ? '' : suffix}` || '/';
}

export function alternateLanguagePaths(path: string) {
  return {
    vi: localizedPath('vi', path),
    en: localizedPath('en', path),
    'x-default': localizedPath('vi', path),
  };
}

export function absoluteLanguagePaths(base: URL, path: string) {
  return {
    vi: new URL(localizedPath('vi', path), base).toString(),
    en: new URL(localizedPath('en', path), base).toString(),
    'x-default': new URL(localizedPath('vi', path), base).toString(),
  };
}
