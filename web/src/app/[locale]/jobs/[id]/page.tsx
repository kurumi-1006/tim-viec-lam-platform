import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  BriefcaseBusiness,
  CalendarDays,
  CircleCheck,
  Clock3,
  ExternalLink,
  MapPin,
  MapPinned,
  UsersRound,
  WalletCards,
  type LucideIcon,
} from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { JobVisual } from '@/components/job-visual';
import { JobActions } from '@/components/job-actions';
import { JobShareActions } from '@/components/job-share-actions';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { getJob, getJobs, JobApiError, type Job } from '@/lib/api';
import { absoluteLanguagePaths, getSiteUrl, localizedPath } from '@/lib/seo';
import { safeExternalUrl } from '@/lib/external-url';
import { statusLabel as formatStatusLabel } from '@/lib/status-labels';

type DescriptionSection = { heading: string; paragraphs: string[]; bullets: string[] };

const sectionHeadings: Record<string, [string, string]> = {
  'key responsibilities': ['Trách nhiệm chính', 'Key responsibilities'],
  responsibilities: ['Trách nhiệm chính', 'Responsibilities'],
  'what you’ll do': ['Bạn sẽ làm gì', 'What you’ll do'],
  'what you\'ll do': ['Bạn sẽ làm gì', 'What you’ll do'],
  'what you will do': ['Bạn sẽ làm gì', 'What you will do'],
  'skills & experience': ['Kỹ năng và kinh nghiệm', 'Skills & experience'],
  'skills and experience': ['Kỹ năng và kinh nghiệm', 'Skills and experience'],
  requirements: ['Yêu cầu', 'Requirements'],
  qualifications: ['Yêu cầu', 'Qualifications'],
  'job description': ['Mô tả công việc', 'Job description'],
  'about role': ['Về công việc', 'About the role'],
  'about the role': ['Về công việc', 'About the role'],
  'project overview': ['Tổng quan dự án', 'Project overview'],
  'project scope': ['Phạm vi dự án', 'Project scope'],
  deliverables: ['Sản phẩm bàn giao', 'Deliverables'],
  'timeline & acceptance': ['Tiến độ và nghiệm thu', 'Timeline & acceptance'],
  'timeline and acceptance': ['Tiến độ và nghiệm thu', 'Timeline and acceptance'],
  'application process': ['Quy trình ứng tuyển', 'Application process'],
  'what we offer': ['Quyền lợi', 'What we offer'],
  benefits: ['Quyền lợi', 'Benefits'],
  'what you will learn': ['Bạn sẽ học được', 'What you will learn'],
  'what you’ll learn': ['Bạn sẽ học được', 'What you’ll learn'],
  'what you\'ll learn': ['Bạn sẽ học được', 'What you’ll learn'],
  'trách nhiệm chính': ['Trách nhiệm chính', 'Key responsibilities'],
  'yêu cầu': ['Yêu cầu', 'Requirements'],
  'mô tả công việc': ['Mô tả công việc', 'Job description'],
  'kỹ năng và kinh nghiệm': ['Kỹ năng và kinh nghiệm', 'Skills & experience'],
  'quyền lợi': ['Quyền lợi', 'Benefits'],
  'phạm vi dự án': ['Phạm vi dự án', 'Project scope'],
  'sản phẩm bàn giao': ['Sản phẩm bàn giao', 'Deliverables'],
  'tiến độ và nghiệm thu': ['Tiến độ và nghiệm thu', 'Timeline & acceptance'],
};

function parseDescription(description: string, locale: string): DescriptionSection[] {
  const sections: DescriptionSection[] = [{ heading: '', paragraphs: [], bullets: [] }];
  const headingPattern = /^(about( the)? role|project overview|project scope|job description|key responsibilities|responsibilities|deliverables|timeline(?:\s*&\s*|\s+and\s+)acceptance|application process|what we offer|benefits|what you(?:(?:'|’)ll| will) (?:do|learn)|skills?(?:\s*&\s*|\s+and\s+)?experience|requirements|qualifications|yêu cầu|mô tả công việc|trách nhiệm(?: chính)?|kỹ năng và kinh nghiệm|quyền lợi|phạm vi dự án|sản phẩm bàn giao|tiến độ và nghiệm thu)$/i;

  for (const rawLine of description.split(/\r?\n+/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const heading = line.replace(/^[#*_]+\s*|\s*[*_]+$/g, '').replace(/:$/, '').trim();
    if (heading.length < 80 && headingPattern.test(heading)) {
      const normalized = heading.toLocaleLowerCase('en-US');
      const translatedHeading = sectionHeadings[normalized]?.[locale === 'vi' ? 0 : 1] ?? heading;
      sections.push({ heading: translatedHeading, paragraphs: [], bullets: [] });
      continue;
    }
    const bullet = line.match(/^(?:[-•*]|\d+[.)])\s+(.*)$/);
    if (bullet) sections[sections.length - 1].bullets.push(bullet[1]);
    else sections[sections.length - 1].paragraphs.push(line);
  }

  return sections.filter((section) => section.paragraphs.length || section.bullets.length);
}

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const [{ id }, locale] = await Promise.all([params, getLocale()]);
  let job: Job;
  try {
    job = await getJob(id);
  } catch (error) {
    if (error instanceof JobApiError && error.status === 404) notFound();
    throw error;
  }
  const siteUrl = getSiteUrl();
  const basePath = `/jobs/${encodeURIComponent(job.id)}`;
  const description = (locale === 'vi'
    ? job.descriptionVi ?? job.description
    : job.descriptionEn ?? job.description).replace(/\s+/g, ' ').trim().slice(0, 300);
  return {
    title: job.title,
    description,
    ...(siteUrl ? {
      alternates: {
        canonical: new URL(localizedPath(locale, basePath), siteUrl),
        languages: absoluteLanguagePaths(siteUrl, basePath),
      },
      openGraph: {
        type: 'website',
        title: `${job.title} | Tìm Việc Làm`,
        description,
        url: new URL(localizedPath(locale, basePath), siteUrl),
      },
    } : {}),
  };
}

function employmentLabel(value: string | null | undefined, locale: string) {
  if (!value) return null;
  const labels: Record<string, [string, string]> = {
    FULL_TIME: ['Toàn thời gian', 'Full time'],
    PART_TIME: ['Bán thời gian', 'Part time'],
    CONTRACT: ['Hợp đồng', 'Contract'],
    INTERNSHIP: ['Thực tập', 'Internship'],
    TEMPORARY: ['Thời vụ', 'Temporary'],
  };
  return labels[value]?.[locale === 'vi' ? 0 : 1] ?? value.replaceAll('_', ' ');
}

function statusLabel(value: string, locale: string) {
  return formatStatusLabel(value, locale);
}

function formatPostedDate(value: string | undefined, locale: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function formatJobLocations(job: Job, locale: string) {
  const locations = job.locations ?? [];
  if (!locations.length) return job.location || (job.isRemote ? (locale === 'vi' ? 'Làm việc từ xa' : 'Remote') : locale === 'en' ? 'Vietnam' : 'Việt Nam');
  return locations.map((item) => {
    const cityAndRegion = [item.city, item.region].filter((value, index, values) => value && values.indexOf(value) === index).join(', ');
    const country = item.countryCode === 'VN' ? (locale === 'vi' ? 'Việt Nam' : 'Vietnam') : item.countryCode;
    if (item.workArrangement.toUpperCase() === 'REMOTE') return `${locale === 'vi' ? 'Từ xa' : 'Remote'} · ${cityAndRegion || country}`;
    return cityAndRegion || country;
  }).join(' · ');
}

function arrangementLabel(value: string, locale: string) {
  const labels: Record<string, [string, string]> = {
    ONSITE: ['Tại văn phòng', 'On-site'],
    HYBRID: ['Linh hoạt', 'Hybrid'],
    REMOTE: ['Từ xa', 'Remote'],
  };
  return labels[value.toUpperCase()]?.[locale === 'vi' ? 0 : 1] ?? value;
}

function getCompensation(job: Job, locale: string, negotiable: string) {
  const min = job.salaryMin ?? job.budgetMin;
  const max = job.salaryMax ?? job.budgetMax;
  if (min == null && max == null) return negotiable;
  const currency = job.currency || 'VND';
  const format = (value: number | string) =>
    new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: currency === 'VND' ? 0 : 2,
    }).format(Number(value));
  if (min == null) return `≤ ${format(max!)}`;
  if (max == null) return `≥ ${format(min!)}`;
  return `${format(min!)} – ${format(max)}`;
}

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string | null | undefined;
}) {
  if (!value) return null;
  return (
    <div className="grid grid-cols-[20px_minmax(0,1fr)] gap-x-3">
      <Icon aria-hidden="true" className="row-span-2 mt-0.5 size-5 shrink-0 text-primary" />
      <dt className="text-sm font-medium text-foreground">{label}</dt>
      <dd className="col-start-2 mt-1 break-words text-sm leading-6 text-muted-foreground">{value}</dd>
    </div>
  );
}

export default async function JobDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, t, locale] = await Promise.all([
    params,
    getTranslations('jobs'),
    getLocale(),
  ]);
  let job: Job;
  try {
    job = await getJob(id);
  } catch (error) {
    if (error instanceof JobApiError && error.status === 404) notFound();
    throw error;
  }

  const employment = job.category === 'EMPLOYMENT';
  const compensation = getCompensation(job, locale, t('negotiable'));
  const posted = formatPostedDate(job.publishedAt ?? job.createdAt, locale);
  const closesAt = formatPostedDate(job.closesAt ?? undefined, locale);
  const location = formatJobLocations(job, locale);
  const organization: NonNullable<Job['organization']> = job.organization ?? { name: job.client?.companyName ?? (locale === 'en' ? 'Employer' : 'Nhà tuyển dụng'), verificationStatus: 'UNVERIFIED' };
  const organizationDescription = locale === 'vi'
    ? organization.descriptionVi ?? organization.description
    : organization.descriptionEn ?? organization.description;
  const organizationIndustry = locale === 'vi'
    ? organization.industryVi ?? organization.industry
    : organization.industryEn ?? organization.industry;
  const arrangements = [...new Set((job.locations ?? []).map((item) => item.workArrangement.toUpperCase()))];
  const primaryArrangement = arrangements[0] ?? (job.isRemote ? 'REMOTE' : null);
  const description = locale === 'vi'
    ? job.descriptionVi ?? job.description
    : job.descriptionEn ?? job.description;
  const companyIdentifier = job.organization?.slug ?? job.organization?.id ?? job.client?.id;
  const companyProfileHref = companyIdentifier
    ? localizedPath(locale, `/companies/${encodeURIComponent(companyIdentifier)}`)
    : null;
  const organizationWebsite = safeExternalUrl(job.organization?.website);
  const mapLocation = job.locations?.find((item) => item.workArrangement.toUpperCase() !== 'REMOTE' && (item.city || item.region));
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: description.replace(/\s+/g, ' ').trim().slice(0, 5000),
    datePosted: job.publishedAt ?? job.createdAt,
    ...(job.closesAt ? { validThrough: job.closesAt } : {}),
    employmentType: job.employmentType === 'CONTRACT'
      ? 'CONTRACTOR'
      : job.employmentType === 'INTERNSHIP'
        ? 'INTERN'
        : job.employmentType,
    hiringOrganization: {
      '@type': 'Organization',
      name: job.organization?.name ?? job.client?.companyName ?? (locale === 'en' ? 'Employer' : 'Nhà tuyển dụng'),
      ...(organizationWebsite ? { sameAs: organizationWebsite } : {}),
      ...(job.organization?.logoUrl ? { logo: job.organization.logoUrl } : {}),
    },
    ...(job.isRemote ? { jobLocationType: 'TELECOMMUTE' } : {}),
    ...(!job.isRemote && mapLocation ? {
      jobLocation: {
        '@type': 'Place',
        address: {
          '@type': 'PostalAddress',
          ...(mapLocation.city ? { addressLocality: mapLocation.city } : {}),
          ...(mapLocation.region ? { addressRegion: mapLocation.region } : {}),
          addressCountry: mapLocation.countryCode,
        },
      },
    } : {}),
  };
  const jobType = employment
    ? employmentLabel(job.employmentType, locale) ?? t('employment')
    : t('freelance');
  const descriptionSections = parseDescription(description, locale);
  const mapPoint = job.locations?.find((item) => item.workArrangement.toUpperCase() !== 'REMOTE' && (item.latitude || item.longitude));
  const mapLocationName = mapLocation
    ? [
        mapLocation.city,
        mapLocation.region,
        mapLocation.countryCode === 'VN' ? (locale === 'vi' ? 'Việt Nam' : 'Vietnam') : mapLocation.countryCode,
      ].filter((value, index, values) => value && values.indexOf(value) === index).join(', ')
    : null;
  const mapQuery = mapPoint
    ? `${mapPoint.latitude ?? ''},${mapPoint.longitude ?? ''}`
    : mapLocationName
      ? mapLocationName
      : job.location && !['remote', 'từ xa', 'anywhere'].includes(job.location.trim().toLocaleLowerCase(locale === 'vi' ? 'vi' : 'en'))
        ? job.location
        : null;
  let related: Job[] = [];
  try {
    const relatedQuery = new URLSearchParams({ limit: '4' });
    if (job.category) relatedQuery.set('category', job.category);
    related = (await getJobs(`?${relatedQuery.toString()}`)).filter((item) => item.id !== job.id).slice(0, 3);
  } catch {
    related = [];
  }

  return (
    <>
      <SiteHeader />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
      <main className="min-h-screen bg-background">
      <section className="border-b border-border bg-muted">
          <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
            <Link href="/jobs" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
              <ArrowLeft aria-hidden="true" className="size-4" />
              {t('back')}
            </Link>

            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 gap-4 sm:gap-5">
                <JobVisual
                  jobId={job.id}
                  companyName={organization.name}
                  title={job.title}
                  className="size-14 rounded-lg sm:size-20"
                />
                <div className="min-w-0">
                  <div className="mb-1 flex min-w-0 items-center gap-2 text-sm font-medium text-muted-foreground">
                    <span className="truncate">{organization.name}</span>
                    {organization.verificationStatus === 'VERIFIED' && <BadgeCheck aria-label={locale === 'vi' ? 'Nhà tuyển dụng đã xác minh' : 'Verified employer'} className="size-4 shrink-0 text-primary" />}
                  </div>
                  <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">{job.title}</h1>
                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
                    {location && <span className="inline-flex items-center gap-2"><MapPin aria-hidden="true" className="size-4 text-primary" />{location}</span>}
                    {primaryArrangement && <span className="inline-flex items-center gap-2"><BriefcaseBusiness aria-hidden="true" className="size-4 text-primary" />{arrangementLabel(primaryArrangement, locale)}</span>}
                    {posted && <span className="inline-flex items-center gap-2"><Clock3 aria-hidden="true" className="size-4 text-primary" />{t('postedOn', { date: posted })}</span>}
                    <span className="inline-flex items-center gap-2"><WalletCards aria-hidden="true" className="size-4 text-primary" />{compensation}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Badge>{statusLabel(job.status, locale)}</Badge>
                    <Badge>{jobType}</Badge>
                    {job.isRemote && <Badge className="bg-accent text-accent-foreground">{t('remote')}</Badge>}
                    {(job.skills ?? []).slice(0, 4).map((item) => item.skill?.name && (
                      <Badge key={item.skill.name} className="bg-background text-muted-foreground">{item.skill.name}</Badge>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex w-full items-center gap-2 sm:w-auto lg:pl-8">
                <JobActions key={`${job.id}-application`} jobId={job.id} employment={employment} currency={job.currency || 'VND'} mode="form" />
                <JobActions key={`${job.id}-save`} jobId={job.id} employment={employment} currency={job.currency || 'VND'} mode="toolbar" />
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto grid max-w-7xl items-start gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-y-0 lg:px-8 lg:py-12">
          <div className="contents min-w-0 lg:col-start-1 lg:row-start-1 lg:block lg:space-y-8">
            <section aria-labelledby="job-description-heading" className="order-1 min-w-0 space-y-6">
              <div>
                <h2 id="job-description-heading" className="text-xl font-semibold text-foreground">{t('details')}</h2>
                {descriptionSections.length > 0 ? (
                  <div className="mt-5 space-y-7 text-sm leading-7 text-muted-foreground sm:text-base">
                    {descriptionSections.map((section, index) => (
                    <section key={`${section.heading}-${index}`} className="space-y-3">
                      {section.heading && <h3 className="text-base font-semibold text-foreground sm:text-lg">{section.heading}</h3>}
                      {section.paragraphs.map((paragraph, paragraphIndex) => <p key={`${paragraphIndex}-${paragraph}`}>{paragraph}</p>)}
                      {section.bullets.length > 0 && (
                        <ul className="space-y-3 pl-5 marker:text-primary">
                          {section.bullets.map((bullet, bulletIndex) => <li key={`${bulletIndex}-${bullet}`} className="pl-1">{bullet}</li>)}
                        </ul>
                      )}
                    </section>
                    ))}
                  </div>
                ) : (
                  <p className="mt-5 text-sm leading-7 text-muted-foreground sm:text-base">{locale === 'vi' ? 'Nhà tuyển dụng chưa cung cấp mô tả cho cơ hội này.' : 'The employer has not provided a description for this opportunity.'}</p>
                )}
              </div>
            </section>

            <section aria-labelledby="share-job-heading" className="order-3 flex flex-col gap-3 border-y border-border py-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 id="share-job-heading" className="text-sm font-semibold text-foreground">{t('shareJob')}</h2>
              <JobShareActions />
            </section>

            {related.length > 0 && (
              <section aria-labelledby="related-jobs-heading" className="order-4">
                <div className="mb-4 flex items-end justify-between gap-3">
                  <div>
                    <h2 id="related-jobs-heading" className="text-xl font-semibold text-foreground">{t('relatedJobs')}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{t('relatedJobsIntro')}</p>
                  </div>
                  <Link href="/jobs" className="hidden items-center gap-1 text-sm font-medium text-primary hover:underline sm:inline-flex">
                    {t('browseAll')}<ArrowUpRight aria-hidden="true" className="size-4" />
                  </Link>
                </div>
                <div className="space-y-3">
                  {related.map((item) => (
                    <Link key={item.id} href={`/jobs/${item.id}`} className="group block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <Card className="rounded-lg border-border shadow-none transition-colors group-hover:border-primary/40 group-hover:bg-accent/30">
                        <CardContent className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center sm:p-5">
                          <div className="min-w-0">
                            <h3 className="truncate font-semibold text-foreground group-hover:text-primary">{item.title}</h3>
                            <p className="mt-1 text-sm text-muted-foreground">{item.client?.companyName ?? (locale === 'en' ? 'Employer' : 'Nhà tuyển dụng')}{item.location ? ` · ${item.location}` : ''}</p>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
                            {t('viewJob')}<ArrowUpRight aria-hidden="true" className="size-4" />
                          </span>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>

          <aside className="order-2 min-w-0 space-y-5 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1 lg:order-none">
            <Card id="job-overview" className="scroll-mt-24 rounded-lg border-border bg-muted/50 shadow-none">
              <CardContent className="p-5 sm:p-6">
                <h2 className="text-lg font-semibold text-foreground">{t('jobOverview')}</h2>
                <dl className="mt-6 space-y-5">
                  <DetailRow icon={CalendarDays} label={t('datePosted')} value={posted} />
                  <DetailRow icon={Clock3} label={locale === 'vi' ? 'Hạn ứng tuyển' : 'Application deadline'} value={closesAt} />
                  <DetailRow icon={CircleCheck} label={t('jobStatus')} value={statusLabel(job.status, locale)} />
                  <DetailRow icon={MapPin} label={t('location')} value={location} />
                  {primaryArrangement && <DetailRow icon={BriefcaseBusiness} label={locale === 'vi' ? 'Hình thức làm việc' : 'Work arrangement'} value={arrangementLabel(primaryArrangement, locale)} />}
                  <DetailRow icon={BriefcaseBusiness} label={t('jobTitle')} value={job.title} />
                  <DetailRow icon={BriefcaseBusiness} label={t('jobType')} value={jobType} />
                  {!employment && <DetailRow icon={Clock3} label={t('contractType')} value={job.type === 'HOURLY' ? t('hourly') : t('fixedPrice')} />}
                  <DetailRow icon={WalletCards} label={employment ? (locale === 'vi' ? 'Mức lương' : 'Salary') : (locale === 'vi' ? 'Ngân sách' : 'Budget')} value={compensation} />
                </dl>
              </CardContent>
            </Card>

            {mapQuery && (
              <Card className="overflow-hidden rounded-lg border-border shadow-none">
                <CardContent className="p-5 pb-3 sm:p-6 sm:pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold text-foreground">{t('jobLocation')}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">{mapLocationName}</p>
                    </div>
                    <MapPinned aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />
                  </div>
                </CardContent>
                <iframe
                  title={t('mapForLocation', { location: mapLocationName ?? mapQuery })}
                  src={`https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`}
                  className="h-48 w-full border-0 bg-muted"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
                <CardContent className="p-4 pt-3 sm:px-6">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                  >
                    {t('openMap')}<ExternalLink aria-hidden="true" className="size-3.5" />
                  </a>
                </CardContent>
              </Card>
            )}

            {(job.skills?.length ?? 0) > 0 && (
              <Card className="rounded-lg border-border bg-muted/50 shadow-none">
                <CardContent className="p-5 sm:p-6">
                  <h2 className="text-lg font-semibold text-foreground">{t('jobSkills')}</h2>
                  <div className="mt-4 grid gap-2">
                    {(job.skills ?? []).map((item) => item.skill?.name && (
                      <div key={item.skill.id ?? item.skill.name} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2.5">
                        <span className="text-sm font-medium text-foreground">{item.skill.name}</span>
                        <span className="flex flex-wrap items-center gap-2">
                          <Badge variant={item.isRequired === false ? 'outline' : 'secondary'}>{item.isRequired === false ? (locale === 'vi' ? 'Ưu tiên' : 'Preferred') : (locale === 'vi' ? 'Bắt buộc' : 'Required')}</Badge>
                          {item.minimumLevel != null && <span className="text-xs text-muted-foreground">{locale === 'vi' ? `Tối thiểu cấp ${item.minimumLevel}` : `Minimum level ${item.minimumLevel}`}</span>}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            <Card className="rounded-lg border-border shadow-none">
              <CardContent className="flex items-start gap-3 p-5 sm:p-6">
                <Avatar className="size-11 shrink-0 rounded-md border border-border bg-background">
                  {(organization.logoUrl ?? job.client?.logoUrl) && (
                    <AvatarImage src={organization.logoUrl ?? job.client?.logoUrl ?? ''} alt="" />
                  )}
                  <AvatarFallback className="rounded-md bg-primary/10 text-xs font-semibold text-primary">
                    {organization.name.slice(0, 2).toLocaleUpperCase(locale === 'vi' ? 'vi' : 'en')}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">{t('companyInfo')}</p>
                  <h2 className="mt-1 truncate font-semibold text-foreground">{organization.name}</h2>
                  {organization.verificationStatus === 'VERIFIED' && <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary"><BadgeCheck aria-hidden="true" className="size-3.5" />{locale === 'vi' ? 'Đã xác minh' : 'Verified employer'}</p>}
                  {organizationIndustry && <p className="mt-2 text-sm text-muted-foreground">{organizationIndustry}</p>}
                  {organizationDescription && <p className="mt-3 text-sm leading-6 text-muted-foreground">{organizationDescription}</p>}
                  {organization.sizeBand && <p className="mt-3 inline-flex items-center gap-2 text-sm text-muted-foreground"><UsersRound aria-hidden="true" className="size-4" />{locale === 'vi' ? `Quy mô ${organization.sizeBand} nhân sự` : `${organization.sizeBand} employees`}</p>}
                  {organizationWebsite && <a href={organizationWebsite} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">{organizationWebsite}<ExternalLink aria-hidden="true" className="size-3.5" /></a>}
                  {companyProfileHref && <Link href={companyProfileHref} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">{t('viewCompanyProfile')}<ArrowUpRight aria-hidden="true" className="size-3.5" /></Link>}
                  {job.client?.user?.displayName && job.client.user.displayName !== job.client.companyName && (
                    <p className="mt-1 text-sm text-muted-foreground">{job.client.user.displayName}</p>
                  )}
                </div>
              </CardContent>
            </Card>

          </aside>
        </div>
      </main>
    </>
  );
}
