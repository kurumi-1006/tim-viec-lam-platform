import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';

const intlMiddleware = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  const locale = request.headers.get('x-next-intl-locale');
  const isKnownLocale = routing.locales.includes(locale as 'vi' | 'en');
  const isRewrittenLocalePath =
    isKnownLocale &&
    (request.nextUrl.pathname === `/${locale}` ||
      request.nextUrl.pathname.startsWith(`/${locale}/`));

  // next-intl can rewrite an unprefixed URL to /{locale}/... and mark the
  // internal request with this header. Skip a second proxy pass on that
  // internal rewrite target so locale negotiation doesn't redirect it again.
  if (isRewrittenLocalePath) return NextResponse.next();

  return intlMiddleware(request);
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
