export type ApiPage<T> = {
  items: T[];
  page?: number;
  limit?: number;
  total?: number;
  pages?: number;
};

type ApiEnvelope<T> = {
  data?: T;
  meta?: { page: number; limit: number; total: number; pages: number };
  error?: { message?: string; code?: string; requestId?: string };
  requestId?: string;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Calls the same-origin BFF and normalizes the API's paginated envelope. */
export async function clientApi<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  let response: Response;
  const headers = new Headers(init?.headers);
  const isFormData =
    typeof FormData !== 'undefined' && init?.body instanceof FormData;
  if (!headers.has('Content-Type') && !isFormData)
    headers.set('Content-Type', 'application/json');
  try {
    response = await fetch(`/api/backend${path}`, {
      ...init,
      headers,
    });
  } catch {
    throw new ApiError(
      'Không kết nối được API. Hãy khởi động các dịch vụ Tìm Việc Làm rồi thử lại.',
      0,
    );
  }

  const payload = (await response
    .json()
    .catch(() => null)) as ApiEnvelope<unknown> | null;
  if (!response.ok) {
    throw new ApiError(
      payload?.error?.message ?? `Yêu cầu thất bại (${response.status}).`,
      response.status,
      payload?.error?.requestId ?? payload?.requestId,
    );
  }

  const data = payload && 'data' in payload ? payload.data : payload;
  if (Array.isArray(data) && payload?.meta) {
    return {
      items: data,
      page: payload.meta.page,
      limit: payload.meta.limit,
      total: payload.meta.total,
      pages: payload.meta.pages,
    } as T;
  }
  return data as T;
}
