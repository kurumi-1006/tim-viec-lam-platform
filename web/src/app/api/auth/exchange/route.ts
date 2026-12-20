import { getAuth } from '@/lib/auth';
import { hasTrustedOrigin } from '@/lib/security';
import { NextResponse } from 'next/server';

const apiUrl =
  process.env.WEB_API_INTERNAL_URL ??
  process.env.API_INTERNAL_URL ??
  'http://127.0.0.1:3000/api/v1';
const accessCookie = 'timvieclam_access';
const refreshCookie = 'timvieclam_refresh';

type ExchangeResult = {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
};

export async function POST(request: Request) {
  if (!hasTrustedOrigin(request)) {
    return NextResponse.json(
      { error: { code: 'UNTRUSTED_ORIGIN' } },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const session = await getAuth().api.getSession({ headers: request.headers });
  if (!session?.user.email || session.user.emailVerified !== true) {
    return NextResponse.json(
      { error: { code: 'AUTH_REQUIRED' } },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const bridgeSecret = process.env.AUTH_BRIDGE_SECRET;
  if (!bridgeSecret || bridgeSecret.length < 32) {
    return NextResponse.json(
      { error: { code: 'AUTH_BRIDGE_NOT_CONFIGURED' } },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${apiUrl}/auth/oauth/exchange`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-auth-bridge-secret': bridgeSecret,
      },
      body: JSON.stringify({
        email: session.user.email,
        displayName: session.user.name || session.user.email.split('@')[0],
      }),
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json(
      { error: { code: 'API_UNAVAILABLE' } },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const payload = await upstream.json().catch(() => null) as
    | { data?: ExchangeResult; error?: unknown }
    | null;
  const tokens = payload?.data;
  if (!upstream.ok || !tokens?.accessToken || !tokens.refreshToken) {
    return NextResponse.json(
      { error: { code: 'AUTH_EXCHANGE_FAILED' } },
      {
        status: upstream.ok ? 502 : upstream.status,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  }

  const response = NextResponse.json(
    { data: { signedIn: true } },
    { headers: { 'Cache-Control': 'no-store' } },
  );
  response.cookies.set(accessCookie, tokens.accessToken, cookieOptions(parseDuration(tokens.expiresIn)));
  response.cookies.set(refreshCookie, tokens.refreshToken, cookieOptions(7 * 24 * 60 * 60));
  return response;
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}

function parseDuration(value: string) {
  const match = /^(\d+)(s|m|h|d)$/.exec(value);
  if (!match) return 900;
  const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
  return Number(match[1]) * multipliers[match[2] as keyof typeof multipliers];
}
