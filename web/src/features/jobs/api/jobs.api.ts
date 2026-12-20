import { API_URL } from '@/lib/http';
import type { Job } from '../types/job';

export type JobPage = {
  items: Job[];
  page: number;
  limit: number;
  total: number;
  pages: number;
};

export type JobSummary = {
  featuredJobs: Job[];
  totals: { openJobs: number; companies: number; remoteJobs: number };
};

export class JobApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'JobApiError';
  }
}

type JobsEnvelope<T> = {
  data: T;
  meta?: { page?: number; limit?: number; total?: number; pages?: number };
};

const JOBS_PER_PAGE = 10;

async function jobsEnvelope<T>(
  path: string,
  init?: RequestInit & { next?: { revalidate?: number; tags?: string[] } },
): Promise<JobsEnvelope<T>> {
  const response = await fetch(API_URL + path, {
    ...init,
    ...(!init?.next?.revalidate ? { cache: init?.cache ?? 'no-store' } : {}),
    signal: init?.signal ?? AbortSignal.timeout(8_000),
  });
  const payload = (await response.json().catch(() => null)) as {
    data?: T;
    meta?: JobsEnvelope<T>['meta'];
    error?: { message?: string };
  } | null;
  if (!response.ok) {
    throw new JobApiError(
      response.status,
      payload?.error?.message ?? 'Job service returned ' + response.status + '.',
    );
  }
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return { data: payload.data as T, meta: payload.meta };
  }
  return { data: payload as T };
}

async function jobsRequest<T>(
  path: string,
  init?: RequestInit & { next?: { revalidate?: number; tags?: string[] } },
): Promise<T> {
  return (await jobsEnvelope<T>(path, init)).data;
}

export async function getJobPage(query = ''): Promise<JobPage> {
  const params = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query);
  const page = Math.max(1, Number(params.get('page')) || 1);
  params.set('page', String(page));
  params.set('limit', String(JOBS_PER_PAGE));

  const envelope = await jobsEnvelope<Job[] | Partial<JobPage>>(
    '/jobs?' + params.toString(),
  );
  const data = envelope.data;
  if (Array.isArray(data)) {
    const total = Number(envelope.meta?.total ?? data.length);
    const limit = Number(envelope.meta?.limit ?? JOBS_PER_PAGE);
    return {
      items: data,
      page: Number(envelope.meta?.page ?? page),
      limit,
      total,
      pages: Number(envelope.meta?.pages ?? Math.ceil(total / limit)),
    };
  }
  if (data && Array.isArray(data.items)) {
    const items = data.items as Job[];
    const total = Number(data.total ?? items.length);
    const limit = Number(data.limit ?? JOBS_PER_PAGE);
    return {
      items,
      page: Number(data.page ?? page),
      limit,
      total,
      pages: Number(data.pages ?? Math.ceil(total / limit)),
    };
  }
  throw new Error('Job service returned an invalid page response.');
}

export async function getJobs(query = ''): Promise<Job[]> {
  const data = await jobsRequest<Job[] | { items?: Job[] }>('/jobs' + query);
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.items)) return data.items;
  throw new Error('Job service returned an invalid list response.');
}

export async function getJob(id: string): Promise<Job> {
  return jobsRequest<Job>('/jobs/' + encodeURIComponent(id));
}

export async function getJobSummary(featuredLimit = 4): Promise<JobSummary> {
  const limit = Math.min(12, Math.max(1, Math.floor(featuredLimit)));
  const cacheOptions = process.env.PLAYWRIGHT_TEST === 'true'
    ? undefined
    : { next: { revalidate: 30, tags: ['jobs-summary'] } };
  return jobsRequest<JobSummary>(
    '/jobs/summary?featuredLimit=' + limit,
    cacheOptions,
  );
}

export async function getJobSitemapJobs(): Promise<Job[]> {
  const firstPage = await jobsEnvelope<Job[] | { items?: Job[] }>(
    '/jobs?page=1&limit=100',
    { next: { revalidate: 3600, tags: ['jobs-sitemap'] } },
  );
  const firstItems = Array.isArray(firstPage.data)
    ? firstPage.data
    : firstPage.data?.items ?? [];
  const pages = Math.min(500, Math.max(1, Number(firstPage.meta?.pages ?? 1)));
  const remainingPages: Job[][] = [];
  for (let start = 2; start <= pages; start += 8) {
    const pageNumbers = Array.from(
      { length: Math.min(8, pages - start + 1) },
      (_, index) => start + index,
    );
    remainingPages.push(
      ...(await Promise.all(
        pageNumbers.map(async (page) => {
          const envelope = await jobsEnvelope<Job[] | { items?: Job[] }>(
            '/jobs?page=' + page + '&limit=100',
            { next: { revalidate: 3600, tags: ['jobs-sitemap'] } },
          );
          return Array.isArray(envelope.data)
            ? envelope.data
            : envelope.data?.items ?? [];
        }),
      )),
    );
  }
  return [...firstItems, ...remainingPages.flat()].filter(
    (job) => job.status === 'OPEN',
  );
}
