import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { hasTrustedOrigin } from '@/lib/security';

const apiUrl =
  process.env.WEB_API_INTERNAL_URL ??
  process.env.API_INTERNAL_URL ??
  'http://127.0.0.1:3000/api/v1';

export async function POST(request: Request) {
  if (!hasTrustedOrigin(request)) {
    return NextResponse.json(
      { error: { code: 'UNTRUSTED_ORIGIN' } },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const jar = await cookies();
  const access = jar.get('timvieclam_access')?.value;
  if (access)
    await fetch(`${apiUrl}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${access}` },
      cache: 'no-store',
    }).catch(() => undefined);
  const response = NextResponse.json(
    { data: { loggedOut: true } },
    { headers: { 'Cache-Control': 'no-store' } },
  );
  response.cookies.delete('timvieclam_access');
  response.cookies.delete('timvieclam_refresh');
  return response;
}
