export type JobSkill = {
  isRequired?: boolean;
  minimumLevel?: number | null;
  importance?: number | string;
  skill?: {
    id?: string;
    name: string;
    category?: string | null;
  };
};

export type JobLocation = {
  id?: string;
  countryCode: string;
  region?: string | null;
  city?: string | null;
  timezone?: string | null;
  workArrangement: 'ONSITE' | 'HYBRID' | 'REMOTE' | string;
  latitude?: number | string | null;
  longitude?: number | string | null;
};

export type JobOrganization = {
  id?: string;
  slug?: string;
  name: string;
  legalName?: string | null;
  description?: string | null;
  descriptionVi?: string | null;
  descriptionEn?: string | null;
  website?: string | null;
  logoUrl?: string | null;
  industry?: string | null;
  industryVi?: string | null;
  industryEn?: string | null;
  sizeBand?: string | null;
  countryCode?: string | null;
  verificationStatus?: 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED' | string;
};

export type Job = {
  id: string;
  title: string;
  description: string;
  descriptionEn?: string;
  descriptionVi?: string;
  type: 'FIXED' | 'HOURLY';
  category?: 'EMPLOYMENT' | 'FREELANCE';
  employmentType?: string | null;
  minExperienceMonths?: number | null;
  budgetMin?: number | string | null;
  budgetMax?: number | string | null;
  salaryMin?: number | string | null;
  salaryMax?: number | string | null;
  currency: string;
  location?: string | null;
  isRemote: boolean;
  status: string;
  languageCode?: string | null;
  publishedAt?: string | null;
  closesAt?: string | null;
  closedAt?: string | null;
  organizationId?: string | null;
  organization?: JobOrganization | null;
  locations?: JobLocation[];
  client?: {
    id?: string;
    companyName: string;
    logoUrl?: string | null;
    location?: string | null;
    user?: { displayName: string };
  };
  skills?: JobSkill[];
  createdAt?: string;
};
