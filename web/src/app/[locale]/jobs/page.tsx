import Link from 'next/link';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import {
  ArrowUpRight,
  BadgeCheck,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  WalletCards,
} from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { JobVisual } from '@/components/job-visual';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatMoney } from '@/lib/format';
import { JOB_FILTER_KEYS, parseJobSearchFilters } from '@/lib/job-search-filters';
import { currentVietnamProvinceName, VIETNAM_PROVINCES } from '@/lib/vietnam-provinces';
import { getJobPage } from '@/features/jobs/api/jobs.api';
import { JobSortSelect } from '@/features/jobs/components/job-sort-select';
import type { Job } from '@/features/jobs/types/job';
import { cn } from '@/lib/utils';
import { absoluteLanguagePaths, getSiteUrl, localizedPath } from '@/lib/seo';
import { EmptyState, ErrorState } from '@/components/async-state';
import { RetryButton } from '@/components/retry-button';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const en = locale === 'en';
  const siteUrl = getSiteUrl();
  const path = '/jobs';
  return {
    title: en ? 'Find jobs and freelance projects' : 'Tìm việc làm và dự án freelance',
    description: en
      ? 'Search open jobs and freelance projects by role, skills, location, and work arrangement.'
      : 'Tìm việc làm và dự án freelance theo vị trí, kỹ năng, địa điểm và hình thức làm việc.',
    ...(siteUrl ? {
      alternates: {
        canonical: new URL(localizedPath(locale, path), siteUrl),
        languages: absoluteLanguagePaths(siteUrl, path),
      },
    } : {}),
  };
}

function toQueryString(values: Record<string, string>, page?: number) {
  const params = new URLSearchParams();
  for (const key of JOB_FILTER_KEYS) {
    if (values[key]) params.set(key, values[key]);
  }
  if (values.sortOrder) params.set('sortOrder', values.sortOrder);
  if (page) params.set('page', String(page));
  const query = params.toString();
  return query ? `/jobs?${query}` : '/jobs';
}

function formatPostedDate(date: string | undefined, locale: string) {
  if (!date) return null;
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

function compensation(job: Job, negotiable: string) {
  const min = job.salaryMin ?? job.budgetMin;
  const max = job.salaryMax ?? job.budgetMax;
  if (min == null && max == null) return negotiable;
  const currency = job.currency || 'VND';
  if (min == null) return `≤ ${formatMoney(max, currency)}`;
  if (max == null) return `≥ ${formatMoney(min, currency)}`;
  return `${formatMoney(min, currency)} – ${formatMoney(max, currency)}`;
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

function arrangementLabel(value: string, locale: string) {
  const labels: Record<string, [string, string]> = {
    ONSITE: ['Tại văn phòng', 'On-site'],
    HYBRID: ['Linh hoạt', 'Hybrid'],
    REMOTE: ['Từ xa', 'Remote'],
  };
  return labels[value.toUpperCase()]?.[locale === 'vi' ? 0 : 1] ?? value;
}

function jobLocation(job: Job, locale: string) {
  const locations = job.locations ?? [];
  if (!locations.length) return job.location ?? (job.isRemote ? (locale === 'vi' ? 'Từ xa' : 'Remote') : null);
  return locations.map((item) => {
    const cityAndRegion = [item.city, item.region].filter((value, index, values) => value && values.indexOf(value) === index).join(', ');
    const country = item.countryCode === 'VN' ? (locale === 'vi' ? 'Việt Nam' : 'Vietnam') : item.countryCode;
    return item.workArrangement.toUpperCase() === 'REMOTE'
      ? `${arrangementLabel('REMOTE', locale)}${cityAndRegion ? ` · ${cityAndRegion}` : ` · ${country}`}`
      : cityAndRegion || country;
  }).join(' · ');
}

function organizationIndustry(job: Job, locale: string) {
  const organization = job.organization;
  if (!organization) return null;
  return (locale === 'vi' ? organization.industryVi : organization.industryEn) ?? organization.industry;
}

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, t, nav, locale] = await Promise.all([
    searchParams,
    getTranslations('jobs'),
    getTranslations('nav'),
    getLocale(),
  ]);
  const filters = parseJobSearchFilters(params);
  if (filters.location) {
    const province = currentVietnamProvinceName(filters.location);
    if (province) filters.location = province;
    else delete filters.location;
  }
  const requestedPage = Math.max(1, Number(params.page) || 1);
  const sortOrder = params.sortOrder === 'oldest' ? 'oldest' : 'newest';
  filters.sortOrder = sortOrder;
  const query = new URLSearchParams(filters);
  query.set('page', String(requestedPage));

  let result = { items: [] as Job[], page: requestedPage, limit: 10, total: 0, pages: 0 };
  let serviceUnavailable = false;
  try {
    result = await getJobPage(query.toString());
  } catch {
    serviceUnavailable = true;
  }

  const start = result.total ? (result.page - 1) * result.limit + 1 : 0;
  const end = Math.min(result.page * result.limit, result.total);
  const rangePages = Array.from({ length: result.pages }, (_, index) => index + 1);

  return (
    <>
      <SiteHeader />
      <main className="min-h-screen bg-muted/40">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{t('title')}</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">{t('intro')}</p>
            </div>
            <Link href="/dashboard?tab=jobs&create=job" className={buttonVariants({ size: 'lg' })}>
              {nav('postJob')}
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </Link>
          </div>

          <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)] xl:gap-8">
            <aside className="lg:sticky lg:top-6">
              <Card className="rounded-lg border-border shadow-none">
                <CardContent className="p-5 sm:p-6">
                  <div className="mb-5 flex items-center gap-2">
                    <SlidersHorizontal aria-hidden="true" className="size-4 text-primary" />
                    <h2 className="text-base font-semibold text-foreground">{t('filters')}</h2>
                  </div>
                  <form action="/jobs" method="get" className="space-y-5">
                    <input type="hidden" name="sortOrder" value={sortOrder} />
                    <div className="space-y-2">
                      <label htmlFor="job-keyword" className="text-sm font-medium text-foreground">{t('keyword')}</label>
                      <div className="relative">
                        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input id="job-keyword" name="q" defaultValue={filters.q} placeholder={t('keywordHint')} className="h-11 pl-9" />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="job-location" className="text-sm font-medium text-foreground">{t('location')}</label>
                      <div className="relative">
                        <MapPin aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Select name="location" defaultValue={filters.location ?? 'all'}>
                          <SelectTrigger id="job-location" className="h-11 w-full pl-9">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">
                              {locale === 'en' ? 'All provinces and cities' : 'Tất cả tỉnh/thành phố'}
                            </SelectItem>
                            {VIETNAM_PROVINCES.map((province) => (
                              <SelectItem key={province} value={province}>
                                {province}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="job-skill" className="text-sm font-medium text-foreground">{t('skillFilter')}</label>
                      <div className="relative">
                        <Sparkles aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input id="job-skill" name="skill" defaultValue={filters.skill} placeholder={t('skillHint')} className="h-11 pl-9" />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="job-category" className="text-sm font-medium text-foreground">{t('categoryFilter')}</label>
                      <Select name="category" defaultValue={filters.category ?? 'all'}>
                        <SelectTrigger id="job-category" className="h-11 w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">{t('allOpportunities')}</SelectItem>
                          <SelectItem value="EMPLOYMENT">{t('employment')}</SelectItem>
                          <SelectItem value="FREELANCE">{t('freelance')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="employment-type" className="text-sm font-medium text-foreground">{t('employmentTypeFilter')}</label>
                      <Select name="employmentType" defaultValue={filters.employmentType ?? 'all'}>
                        <SelectTrigger id="employment-type" className="h-11 w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">{t('anyWorkType')}</SelectItem>
                          <SelectItem value="FULL_TIME">{employmentLabel('FULL_TIME', locale)}</SelectItem>
                          <SelectItem value="PART_TIME">{employmentLabel('PART_TIME', locale)}</SelectItem>
                          <SelectItem value="CONTRACT">{employmentLabel('CONTRACT', locale)}</SelectItem>
                          <SelectItem value="INTERNSHIP">{employmentLabel('INTERNSHIP', locale)}</SelectItem>
                          <SelectItem value="TEMPORARY">{employmentLabel('TEMPORARY', locale)}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="contract-type" className="text-sm font-medium text-foreground">{t('contractTypeFilter')}</label>
                      <Select name="type" defaultValue={filters.type ?? 'all'}>
                        <SelectTrigger id="contract-type" className="h-11 w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">{t('anyContractType')}</SelectItem>
                          <SelectItem value="FIXED">{t('fixedPrice')}</SelectItem>
                          <SelectItem value="HOURLY">{t('hourly')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="work-arrangement" className="text-sm font-medium text-foreground">{t('workArrangementFilter')}</label>
                      <Select name="workArrangement" defaultValue={filters.workArrangement ?? 'all'}>
                        <SelectTrigger id="work-arrangement" className="h-11 w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">{t('anyArrangement')}</SelectItem>
                          <SelectItem value="ONSITE">{t('onsite')}</SelectItem>
                          <SelectItem value="HYBRID">{t('hybrid')}</SelectItem>
                          <SelectItem value="REMOTE">{t('remote')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <fieldset className="space-y-2">
                      <legend className="text-sm font-medium text-foreground">{t('salaryFilter')}</legend>
                      <div className="grid grid-cols-2 gap-2">
                        <Input id="amount-min" name="amountMin" type="number" min="0" step="any" defaultValue={filters.amountMin} placeholder={t('salaryMin')} className="h-10" />
                        <Input id="amount-max" name="amountMax" type="number" min="0" step="any" defaultValue={filters.amountMax} placeholder={t('salaryMax')} className="h-10" />
                      </div>
                      <Select name="currency" defaultValue={filters.currency ?? 'all'}>
                        <label htmlFor="job-currency" className="text-sm font-medium text-foreground">
                          {locale === 'en' ? 'Currency' : 'Đơn vị tiền tệ'}
                        </label>
                        <SelectTrigger id="job-currency" className="h-10 w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">{t('anyCurrency')}</SelectItem>
                          <SelectItem value="VND">VND</SelectItem>
                          <SelectItem value="USD">USD</SelectItem>
                        </SelectContent>
                      </Select>
                    </fieldset>

                    <div className="flex flex-col gap-2 pt-1">
                      <Button type="submit" className="w-full">
                        <Search aria-hidden="true" className="size-4" />
                        {t('search')}
                      </Button>
                      <Link href="/jobs" className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'w-full' })}>
                        {t('clearFilters')}
                      </Link>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </aside>

            <section aria-labelledby="results-heading" className="min-w-0">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 id="results-heading" className="text-lg font-semibold text-foreground">{t('results')}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {result.total ? t('showingRange', { start, end, total: result.total }) : t('noResultsCount')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                  <JobSortSelect value={sortOrder} />
                  {result.pages > 1 && <p className="m-0 text-sm text-muted-foreground">{t('pageCount', { page: result.page, pages: result.pages })}</p>}
                </div>
              </div>

              <div className="space-y-3">
                {result.items.length ? result.items.map((job) => {
                  const posted = formatPostedDate(job.publishedAt ?? job.createdAt, locale);
                  const kind = job.category === 'EMPLOYMENT' ? employmentLabel(job.employmentType, locale) : t('freelance');
                  const company = job.organization?.name ?? job.client?.companyName ?? (locale === 'en' ? 'Employer' : 'Nhà tuyển dụng');
                  const industry = organizationIndustry(job, locale);
                  const location = jobLocation(job, locale);
                  const arrangements = [...new Set((job.locations ?? []).map((item) => item.workArrangement.toUpperCase()))];
                  const primaryArrangement = arrangements[0] ?? (job.isRemote ? 'REMOTE' : null);
                  return (
                    <Link key={job.id} href={`/jobs/${job.id}`} className="group block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <Card className="rounded-lg border-border shadow-none transition-colors group-hover:border-primary/40 group-hover:bg-accent/30">
                        <CardContent className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:p-5">
                          <div className="flex min-w-0 gap-3 sm:gap-4">
                            <JobVisual
                              jobId={job.id}
                              companyName={company}
                              title={job.title}
                              className="size-11 sm:size-12 rounded-md"
                            />
                            <div className="min-w-0">
                              <h3 className="line-clamp-2 text-base font-semibold text-foreground group-hover:text-primary sm:text-lg">{job.title}</h3>
                              <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                                <span className="truncate">{company}</span>
                                {job.organization?.verificationStatus === 'VERIFIED' && <BadgeCheck aria-label={locale === 'vi' ? 'Nhà tuyển dụng đã xác minh' : 'Verified employer'} className="size-4 shrink-0 text-primary" />}
                                {industry && <span className="hidden sm:inline">· {industry}</span>}
                              </div>
                              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground sm:text-sm">
                                {location && <span className="inline-flex items-center gap-1.5"><MapPin aria-hidden="true" className="size-3.5" />{location}</span>}
                                {primaryArrangement && <span className="inline-flex items-center gap-1.5"><BriefcaseBusiness aria-hidden="true" className="size-3.5" />{arrangementLabel(primaryArrangement, locale)}</span>}
                                {posted && <span className="inline-flex items-center gap-1.5"><Clock3 aria-hidden="true" className="size-3.5" />{t('postedOn', { date: posted })}</span>}
                              </div>
                              <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted-foreground">{job.description}</p>
                              <div className="mt-3 flex flex-wrap gap-2">
                                {kind && <Badge variant="secondary">{kind}</Badge>}
                                {(job.skills ?? []).slice(0, 4).map((item) => item.skill?.name && <Badge key={item.skill.id ?? item.skill.name} variant="outline">{item.skill.name}</Badge>)}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-3 border-t border-border pt-3 text-sm font-medium text-foreground sm:min-w-40 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
                            <span className="inline-flex items-center gap-1.5 text-right"><WalletCards aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />{compensation(job, t('negotiable'))}</span>
                            <span className="inline-flex items-center gap-1 text-primary">{t('viewJob')}<ArrowUpRight aria-hidden="true" className="size-4" /></span>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  );
                }) : serviceUnavailable ? (
                  <ErrorState
                    title={locale === 'vi' ? 'Chưa tải được danh sách việc làm' : 'Job listings could not be loaded'}
                    description={locale === 'vi'
                      ? 'Hệ thống chưa nhận được dữ liệu từ dịch vụ việc làm. Hãy kiểm tra kết nối rồi thử lại; bộ lọc hiện tại vẫn được giữ nguyên.'
                      : 'The job service did not return listing data. Check your connection and retry; your current filters will be preserved.'}
                    action={<RetryButton label={locale === 'vi' ? 'Thử tải lại' : 'Retry loading'} />}
                  />
                ) : (
                  <EmptyState
                    icon={Search}
                    title={t('empty')}
                    description={t('emptyHint')}
                    action={<Link href="/jobs" className={buttonVariants({ variant: 'outline', size: 'sm' })}>{t('clearFilters')}</Link>}
                  />
                )}
              </div>

              {result.pages > 0 && (
                <nav aria-label={t('pagination')} className="mt-7 flex flex-wrap items-center justify-center gap-2">
                  {result.page > 1 ? (
                    <Link href={toQueryString(filters, result.page - 1)} aria-label={t('previousPage')} className={buttonVariants({ variant: 'outline', size: 'icon' })}><ChevronLeft aria-hidden="true" className="size-4" /></Link>
                  ) : (
                    <span aria-disabled="true" className={cn(buttonVariants({ variant: 'outline', size: 'icon' }), 'pointer-events-none opacity-40')}><ChevronLeft aria-hidden="true" className="size-4" /></span>
                  )}
                  {rangePages.map((page) => (
                    <Link key={page} href={toQueryString(filters, page)} aria-current={page === result.page ? 'page' : undefined} className={buttonVariants({ variant: page === result.page ? 'default' : 'outline', size: 'icon' })}>{page}</Link>
                  ))}
                  {result.page < result.pages ? (
                    <Link href={toQueryString(filters, result.page + 1)} aria-label={t('nextPage')} className={buttonVariants({ variant: 'outline', size: 'icon' })}><ChevronRight aria-hidden="true" className="size-4" /></Link>
                  ) : (
                    <span aria-disabled="true" className={cn(buttonVariants({ variant: 'outline', size: 'icon' }), 'pointer-events-none opacity-40')}><ChevronRight aria-hidden="true" className="size-4" /></span>
                  )}
                </nav>
              )}
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
