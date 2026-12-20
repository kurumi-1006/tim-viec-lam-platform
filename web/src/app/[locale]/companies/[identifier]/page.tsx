import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  BriefcaseBusiness,
  MapPin,
  UsersRound,
  WalletCards,
  Globe2,
} from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { getPublicCompany, PublicProfileApiError, type PublicCompany } from '@/features/profiles/api/public-profiles.api';
import { absoluteLanguagePaths, getSiteUrl, localizedPath } from '@/lib/seo';
import { safeExternalUrl } from '@/lib/external-url';

export const dynamic = 'force-dynamic';

async function loadCompany(identifier: string): Promise<PublicCompany> {
  try {
    return await getPublicCompany(identifier);
  } catch (error) {
    if (error instanceof PublicProfileApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ identifier: string }> }): Promise<Metadata> {
  const [{ identifier }, locale] = await Promise.all([params, getLocale()]);
  const company = await loadCompany(identifier);
  const siteUrl = getSiteUrl();
  const basePath = `/companies/${encodeURIComponent(company.slug)}`;
  const description = company.description.replace(/\s+/g, ' ').trim().slice(0, 300);
  return {
    title: company.name,
    description: description || (locale === 'vi' ? 'Thông tin nhà tuyển dụng và các cơ hội đang tuyển trên Tìm Việc Làm.' : 'Employer details and current opportunities on Tìm Việc Làm.'),
    ...(siteUrl ? {
      alternates: {
        canonical: new URL(localizedPath(locale, basePath), siteUrl),
        languages: absoluteLanguagePaths(siteUrl, basePath),
      },
      openGraph: {
        type: 'profile',
        title: `${company.name} | Tìm Việc Làm`,
        description,
        ...(company.logoUrl ? { images: [company.logoUrl] } : {}),
        url: new URL(localizedPath(locale, basePath), siteUrl),
      },
    } : {}),
  };
}

function compensation(job: PublicCompany['jobs'][number], locale: string, negotiable: string) {
  const minimum = job.category === 'EMPLOYMENT' ? job.salaryMin : job.budgetMin;
  const maximum = job.category === 'EMPLOYMENT' ? job.salaryMax : job.budgetMax;
  if (minimum == null && maximum == null) return negotiable;
  const format = (value: number | string) => new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    style: 'currency',
    currency: job.currency || 'VND',
    maximumFractionDigits: job.currency === 'VND' ? 0 : 2,
  }).format(Number(value));
  if (minimum == null) return `≤ ${format(maximum!)}`;
  if (maximum == null) return `≥ ${format(minimum)}`;
  return `${format(minimum)} – ${format(maximum)}`;
}

function jobPlace(job: PublicCompany['jobs'][number], locale: string) {
  if (job.locations.length) {
    return job.locations.map((location) => {
      const city = [location.city, location.region].filter(Boolean).join(', ');
      const country = location.countryCode === 'VN' ? (locale === 'vi' ? 'Việt Nam' : 'Vietnam') : location.countryCode;
      const prefix = location.workArrangement === 'REMOTE' ? (locale === 'vi' ? 'Từ xa' : 'Remote') : '';
      return [prefix, city || country].filter(Boolean).join(' · ');
    }).join(' · ');
  }
  return job.location || (job.isRemote ? (locale === 'vi' ? 'Từ xa' : 'Remote') : null);
}

export default async function CompanyProfilePage({ params }: { params: Promise<{ identifier: string }> }) {
  const [{ identifier }, locale] = await Promise.all([params, getLocale()]);
  const [company, t, jobsT] = await Promise.all([
    loadCompany(identifier),
    getTranslations('companyProfile'),
    getTranslations('jobs'),
  ]);
  const website = safeExternalUrl(company.website);
  const verified = company.verificationStatus === 'VERIFIED';
  const verificationLabel = verified
    ? t('verified')
    : company.verificationStatus === 'PENDING'
      ? t('pending')
      : t('unverified');
  const localePrefix = locale === 'vi' ? '' : `/${locale}`;

  return (
    <>
      <SiteHeader />
      <main className="min-h-screen bg-muted/30">
        <div className="mx-auto w-full max-w-6xl space-y-7 px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
          <Link href={localizedPath(locale, '/jobs')} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ArrowLeft aria-hidden="true" className="size-4" />{jobsT('back')}
          </Link>

          <Card className="rounded-xl border-border shadow-none">
            <CardContent className="flex flex-col gap-6 p-5 sm:flex-row sm:items-start sm:p-8">
              <Avatar role="img" className="size-20 rounded-xl border border-border bg-muted sm:size-24" aria-label={company.name}>
                {company.logoUrl && <AvatarImage src={company.logoUrl} alt="" />}
                <AvatarFallback className="rounded-xl text-2xl font-semibold">{company.name.slice(0, 1).toLocaleUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="m-0 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{company.name}</h1>
                  <Badge variant={verified ? 'secondary' : 'outline'} className="gap-1">
                    {verified && <BadgeCheck aria-hidden="true" className="size-3.5" />}
                    {verificationLabel}
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{t('subtitle')}</p>
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                  {company.industry && <span className="inline-flex items-center gap-2"><BriefcaseBusiness aria-hidden="true" className="size-4 text-primary" />{company.industry}</span>}
                  {company.sizeBand && <span className="inline-flex items-center gap-2"><UsersRound aria-hidden="true" className="size-4 text-primary" />{company.sizeBand}</span>}
                  {company.location && <span className="inline-flex items-center gap-2"><MapPin aria-hidden="true" className="size-4 text-primary" />{company.location}</span>}
                  {!company.location && company.countryCode && <span className="inline-flex items-center gap-2"><MapPin aria-hidden="true" className="size-4 text-primary" />{company.countryCode}</span>}
                  {website && <a href={website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-primary hover:underline"><Globe2 aria-hidden="true" className="size-4" />{t('website')}<ArrowUpRight aria-hidden="true" className="size-3.5" /></a>}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-7 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
            <section aria-labelledby="company-about" className="space-y-3">
              <h2 id="company-about" className="text-lg font-semibold text-foreground">{t('about')}</h2>
              <Card className="rounded-xl border-border shadow-none">
                <CardContent className="p-5 text-sm leading-7 text-muted-foreground sm:p-6">
                  {company.description.trim() ? <p className="m-0 whitespace-pre-line">{company.description}</p> : <p className="m-0">{t('noAbout')}</p>}
                </CardContent>
              </Card>
            </section>

            <section aria-labelledby="company-jobs" className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 id="company-jobs" className="text-lg font-semibold text-foreground">{t('jobs')}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{t('jobsCount', { count: company.jobs.length })}</p>
                </div>
              </div>
              <div className="space-y-3">
                {company.jobs.length ? company.jobs.map((job) => (
                  <Link key={job.id} href={`${localePrefix}/jobs/${job.id}`} className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <Card className="rounded-xl border-border shadow-none transition-colors group-hover:border-primary/40">
                      <CardContent className="p-5 sm:p-6">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="m-0 text-base font-semibold text-foreground group-hover:text-primary">{job.title}</h3>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <Badge variant="secondary">{job.category === 'EMPLOYMENT' ? (locale === 'vi' ? 'Việc làm' : 'Employment') : 'Freelance'}</Badge>
                              {job.isRemote && <Badge variant="outline">{jobsT('remote')}</Badge>}
                              {job.employmentType && <Badge variant="outline">{job.employmentType.replaceAll('_', ' ')}</Badge>}
                            </div>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">{t('viewJob')}<ArrowUpRight aria-hidden="true" className="size-4" /></span>
                        </div>
                        <p className="mt-3 line-clamp-4 whitespace-pre-line text-sm leading-6 text-muted-foreground">{job.description}</p>
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap gap-1.5">{job.skills.slice(0, 5).map(({ skill }) => <Badge key={skill.name} variant="outline">{skill.name}</Badge>)}</div>
                          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                            {jobPlace(job, locale) && <span className="inline-flex items-center gap-1.5"><MapPin aria-hidden="true" className="size-3.5" />{jobPlace(job, locale)}</span>}
                            <span className="inline-flex items-center gap-1.5 font-medium text-foreground"><WalletCards aria-hidden="true" className="size-4 text-primary" />{compensation(job, locale, jobsT('negotiable'))}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                )) : (
                  <Card className="rounded-xl border-dashed shadow-none"><CardContent className="flex min-h-40 items-center justify-center p-6 text-sm text-muted-foreground">{t('noJobs')}</CardContent></Card>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
