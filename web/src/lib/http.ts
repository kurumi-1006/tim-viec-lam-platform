const API_URL =
  process.env.WEB_API_INTERNAL_URL ??
  process.env.API_INTERNAL_URL ??
  'http://127.0.0.1:3000/api/v1';

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    cache: 'no-store',
  });
  const payload = (await response.json().catch(() => null)) as {
    data?: T;
    error?: { message?: string };
  } | null;
  if (!response.ok)
    throw new Error(payload?.error?.message ?? 'Có lỗi xảy ra.');
  return (payload && 'data' in payload ? payload.data : payload) as T;
}

export { API_URL };
