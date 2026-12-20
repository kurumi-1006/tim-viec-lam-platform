import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { hasTrustedOrigin } from '@/lib/security';

const apiUrl =
  process.env.WEB_API_INTERNAL_URL ??
  process.env.API_INTERNAL_URL ??
  'http://127.0.0.1:3000/api/v1';
const accessCookie = 'timvieclam_access';
const refreshCookie = 'timvieclam_refresh';

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}

async function refreshAccess(refreshToken: string) {
  const response = await fetch(`${apiUrl}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
    cache: 'no-store',
  });
  if (!response.ok) return null;
  const payload = await response.json();
  return payload?.data as
    | { accessToken: string; refreshToken: string; expiresIn: string }
    | undefined;
}

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && !hasTrustedOrigin(request)) {
    return NextResponse.json(
      { error: { code: 'UNTRUSTED_ORIGIN', message: 'Request origin is not trusted.' } },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const { path } = await context.params;
  const jar = await cookies();
  let access = jar.get(accessCookie)?.value;
  const refresh = jar.get(refreshCookie)?.value;
  const url = `${apiUrl}/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`;
  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  const suppliedRequestId = request.headers.get('x-request-id');
  const requestId =
    suppliedRequestId && /^[a-zA-Z0-9._-]{1,100}$/.test(suppliedRequestId)
      ? suppliedRequestId
      : crypto.randomUUID();
  headers.set('x-request-id', requestId);
  if (access) headers.set('authorization', `Bearer ${access}`);

  const send = () =>
    fetch(url, {
      method: request.method,
      headers,
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : awaitBody,
      cache: 'no-store',
      signal: request.signal,
    });
  const awaitBody = ['GET', 'HEAD'].includes(request.method)
    ? undefined
    : await request.arrayBuffer();
  let upstream: Response;
  try {
    upstream = await send();
  } catch (cause) {
    const failure =
      cause instanceof Error
        ? `${cause.name}: ${cause.message}`
        : String(cause);
    console.error('Tìm Việc Làm web API proxy request failed', {
      requestId,
      method: request.method,
      apiUrl,
      signalAborted: request.signal.aborted,
      error: failure,
    });
    return NextResponse.json(
      {
        error: {
          code: 'API_UNAVAILABLE',
          message:
            'Tìm Việc Làm API chưa sẵn sàng. Hãy khởi động Docker Compose rồi thử lại.',
          requestId,
        },
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  let refreshed: Awaited<ReturnType<typeof refreshAccess>> | null = null;
  if (upstream.status === 401 && refresh) {
    refreshed = await refreshAccess(refresh);
    if (refreshed) {
      access = refreshed.accessToken;
      headers.set('authorization', `Bearer ${access}`);
      try {
        upstream = await send();
      } catch (cause) {
        const failure =
          cause instanceof Error
            ? `${cause.name}: ${cause.message}`
            : String(cause);
        console.error('Tìm Việc Làm web API retry failed', {
          requestId,
          method: request.method,
          apiUrl,
          signalAborted: request.signal.aborted,
          error: failure,
        });
        return NextResponse.json(
          {
            error: {
              code: 'API_UNAVAILABLE',
              message:
                'Tìm Việc Làm API chưa sẵn sàng. Hãy khởi động Docker Compose rồi thử lại.',
              requestId,
            },
          },
          { status: 503, headers: { 'Cache-Control': 'no-store' } },
        );
      }
    }
  }

  const response = new NextResponse(upstream.body, {
    status: upstream.status,
    headers: {
      'content-type':
        upstream.headers.get('content-type') ?? 'application/json',
      'cache-control': 'no-store',
    },
  });
  const maxAge = Math.max(60, parseDuration(refreshed?.expiresIn ?? '15m'));
  if (refreshed) {
    response.cookies.set(
      accessCookie,
      refreshed.accessToken,
      cookieOptions(maxAge),
    );
    response.cookies.set(
      refreshCookie,
      refreshed.refreshToken,
      cookieOptions(7 * 24 * 60 * 60),
    );
  }
  return response;
}

function parseDuration(value: string) {
  const match = /^(\d+)(s|m|h|d)$/.exec(value);
  if (!match) return 900;
  const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
  return Number(match[1]) * multipliers[match[2] as keyof typeof multipliers];
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
