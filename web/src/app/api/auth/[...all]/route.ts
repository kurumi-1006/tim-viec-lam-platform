import { toNextJsHandler } from 'better-auth/next-js';
import { getAuth } from '@/lib/auth';
import { NextResponse } from 'next/server';

const disabledAuthPaths = new Set([
  '/sign-in/email',
  '/sign-up/email',
  '/forget-password',
  '/reset-password',
  '/email-otp/request-password-reset',
  '/email-otp/reset-password',
  '/email-otp/check-verification-otp',
  '/email-otp/verify-email',
]);

export async function GET(request: Request) {
  if (await isDisabledAuthRequest(request)) return disabledAuthResponse();
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request) {
  if (await isDisabledAuthRequest(request)) return disabledAuthResponse();
  return toNextJsHandler(getAuth()).POST(request);
}

async function isDisabledAuthRequest(request: Request) {
  const path = new URL(request.url).pathname.replace(/^\/api\/auth/, '');
  if (disabledAuthPaths.has(path)) return true;
  if (path !== '/email-otp/send-verification-otp') return false;

  const body = (await request
    .clone()
    .json()
    .catch(() => null)) as { type?: unknown } | null;
  return body?.type !== 'sign-in';
}

function disabledAuthResponse() {
  return NextResponse.json(
    { error: { code: 'AUTH_METHOD_DISABLED' } },
    { status: 404, headers: { 'Cache-Control': 'no-store' } },
  );
}
