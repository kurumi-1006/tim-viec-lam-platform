import { API_URL } from '@/lib/http';

export type PublicCandidate = {
  id: string;
  displayName: string;
  headline: string;
  bio: string;
  location?: string | null;
  hourlyRate?: number | string | null;
  avatarUrl?: string | null;
  skills: Array<{
    level?: number;
    skill: { name: string };
  }>;
  portfolio: Array<{
    id: string;
    title: string;
    description: string;
    url: string;
    skills: string[];
    createdAt: string;
  }>;
  workExperience: Array<{
    id: string;
    title: string;
    companyName: string;
    location?: string | null;
    experienceType: string;
    description: string;
    startedOn: string;
    endedOn?: string | null;
    isCurrent: boolean;
  }>;
  education: Array<{
    id: string;
    institution: string;
    degree?: string | null;
    fieldOfStudy?: string | null;
    description: string;
    startedOn?: string | null;
    endedOn?: string | null;
    status: string;
  }>;
  credentials: Array<{
    id: string;
    name: string;
    issuer: string;
    credentialUrl?: string | null;
    issuedOn?: string | null;
    expiresOn?: string | null;
    verificationStatus: string;
    verifiedAt?: string | null;
  }>;
  rating: number | null;
  reviewCount: number;
  reviews: Array<{
    contractId: string;
    rating: number;
    comment?: string | null;
    createdAt: string;
    reviewer: { displayName: string };
  }>;
};

export type PublicCompany = {
  id: string;
  slug: string;
  name: string;
  description: string;
  website?: string | null;
  logoUrl?: string | null;
  industry?: string | null;
  sizeBand?: string | null;
  countryCode?: string | null;
  location?: string | null;
  verificationStatus: string;
  jobs: Array<{
    id: string;
    title: string;
    description: string;
    category: 'EMPLOYMENT' | 'FREELANCE';
    employmentType?: string | null;
    type: 'FIXED' | 'HOURLY';
    budgetMin?: number | string | null;
    budgetMax?: number | string | null;
    salaryMin?: number | string | null;
    salaryMax?: number | string | null;
    currency: string;
    location?: string | null;
    isRemote: boolean;
    publishedAt?: string | null;
    createdAt: string;
    skills: Array<{ skill: { name: string } }>;
    locations: Array<{
      countryCode: string;
      region?: string | null;
      city?: string | null;
      workArrangement: string;
    }>;
  }>;
};

export class PublicProfileApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'PublicProfileApiError';
  }
}

async function getPublicProfile<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8_000),
  });
  const payload = (await response.json().catch(() => null)) as {
    data?: T;
    error?: { message?: string };
  } | null;

  if (!response.ok) {
    throw new PublicProfileApiError(
      response.status,
      payload?.error?.message ?? `Profile service returned ${response.status}.`,
    );
  }

  return (payload && 'data' in payload ? payload.data : payload) as T;
}

export function getPublicCandidate(id: string) {
  return getPublicProfile<PublicCandidate>(
    `/profiles/freelancers/${encodeURIComponent(id)}`,
  );
}

export function getPublicCompany(identifier: string) {
  return getPublicProfile<PublicCompany>(
    `/profiles/companies/${encodeURIComponent(identifier)}`,
  );
}
