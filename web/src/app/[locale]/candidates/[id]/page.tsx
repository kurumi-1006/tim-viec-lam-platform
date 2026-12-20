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
  ExternalLink,
  GraduationCap,
  MapPin,
  Star,
  WalletCards,
} from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { getPublicCandidate, PublicProfileApiError, type PublicCandidate } from '@/features/profiles/api/public-profiles.api';
import { absoluteLanguagePaths, getSiteUrl, localizedPath } from '@/lib/seo';
import { safeExternalUrl } from '@/lib/external-url';

export const dynamic = 'force-dynamic';

async function loadCandidate(id: string): Promise<PublicCandidate> {
  try {
    return await getPublicCandidate(id);
  } catch (error) {
    if (error instanceof PublicProfileApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const [{ id }, locale] = await Promise.all([params, getLocale()]);
  const candidate = await loadCandidate(id);
  const siteUrl = getSiteUrl();
  const basePath = `/candidates/${encodeURIComponent(candidate.id)}`;
  const description = candidate.bio.replace(/\s+/g, ' ').trim().slice(0, 300);
  return {
    title: `${candidate.displayName}${candidate.headline ? ` — ${candidate.headline}` : ''}`,
    description: description || (locale === 'vi' ? 'Hồ sơ năng lực công khai trên Tìm Việc Làm.' : 'Public professional profile on Tìm Việc Làm.'),
    ...(siteUrl ? {
      alternates: {
        canonical: new URL(localizedPath(locale, basePath), siteUrl),
        languages: absoluteLanguagePaths(siteUrl, basePath),
      },
      openGraph: {
        type: 'profile',
        title: `${candidate.displayName} | Tìm Việc Làm`,
        description,
        ...(candidate.avatarUrl ? { images: [candidate.avatarUrl] } : {}),
        url: new URL(localizedPath(locale, basePath), siteUrl),
      },
    } : {}),
  };
}

function formatDate(value: string | null | undefined, locale: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function dateRange(start: string | null | undefined, end: string | null | undefined, current: boolean, locale: string, currentLabel: string) {
  const from = formatDate(start, locale);
  const to = current ? currentLabel : formatDate(end, locale);
  return [from, to].filter(Boolean).join(' – ');
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(-2).map((part) => part[0]).join('').toLocaleUpperCase();
}

export default async function CandidateProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, locale] = await Promise.all([params, getLocale()]);
  const [candidate, t, jobsT] = await Promise.all([
    loadCandidate(id),
    getTranslations('candidateProfile'),
    getTranslations('jobs'),
  ]);
  const localePrefix = locale === 'vi' ? '' : `/${locale}`;
  const hourlyRate = candidate.hourlyRate == null
    ? null
    : new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 2,
      }).format(Number(candidate.hourlyRate));

  return (
    <>
      <SiteHeader />
      <main className="min-h-screen bg-muted/30">
        <div className="mx-auto w-full max-w-6xl space-y-7 px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
          <Link href={localizedPath(locale, '/jobs')} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ArrowLeft aria-hidden="true" className="size-4" />{jobsT('back')}
          </Link>

          <Card className="rounded-xl border-border shadow-none">
            <CardContent className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:p-8">
              <Avatar className="size-20 border border-border sm:size-24" aria-label={candidate.displayName}>
                {candidate.avatarUrl && <AvatarImage src={candidate.avatarUrl} alt={candidate.displayName} />}
                <AvatarFallback className="text-2xl font-semibold">{initials(candidate.displayName)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <h1 className="m-0 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{candidate.displayName}</h1>
                <p className="mt-2 text-base font-medium text-primary sm:text-lg">{candidate.headline || t('title')}</p>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
                  {candidate.location && <span className="inline-flex items-center gap-2"><MapPin aria-hidden="true" className="size-4 text-primary" />{candidate.location}</span>}
                  {hourlyRate && <span className="inline-flex items-center gap-2"><WalletCards aria-hidden="true" className="size-4 text-primary" />{hourlyRate} / {locale === 'vi' ? 'giờ' : 'hour'}</span>}
                  {candidate.rating != null && <span className="inline-flex items-center gap-1.5"><Star aria-hidden="true" className="size-4 fill-amber-400 text-amber-500" />{candidate.rating.toFixed(1)} ({candidate.reviewCount} {t('rating')})</span>}
                </div>
                <div className="mt-4">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">{t('skills')}</p>
                  <div className="flex flex-wrap gap-2">
                    {candidate.skills.length ? candidate.skills.map(({ skill, level }) => <Badge key={skill.name} variant="secondary">{skill.name}{level ? ` · ${locale === 'vi' ? 'Cấp' : 'Level'} ${level}` : ''}</Badge>) : <span className="text-sm text-muted-foreground">{t('noSkills')}</span>}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.72fr)]">
            <div className="space-y-7">
              <section aria-labelledby="candidate-about" className="space-y-3">
                <h2 id="candidate-about" className="text-lg font-semibold text-foreground">{t('about')}</h2>
                <Card className="rounded-xl border-border shadow-none"><CardContent className="p-5 text-sm leading-7 text-muted-foreground sm:p-6">
                  {candidate.bio.trim() ? <p className="m-0 whitespace-pre-line">{candidate.bio}</p> : <p className="m-0">{t('noAbout')}</p>}
                </CardContent></Card>
              </section>

              <section aria-labelledby="candidate-experience" className="space-y-3">
                <h2 id="candidate-experience" className="text-lg font-semibold text-foreground">{t('experience')}</h2>
                <div className="space-y-3">
                  {candidate.workExperience.length ? candidate.workExperience.map((item) => (
                    <Card key={item.id} className="rounded-xl border-border shadow-none"><CardContent className="flex gap-3 p-5 sm:p-6">
                      <div aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><BriefcaseBusiness className="size-5" /></div>
                      <div className="min-w-0 flex-1">
                        <h3 className="m-0 font-semibold text-foreground">{item.title}</h3>
                        <p className="mt-1 text-sm text-muted-foreground">{item.companyName}{item.location ? ` · ${item.location}` : ''}</p>
                        <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground"><CalendarDays aria-hidden="true" className="size-3.5" />{dateRange(item.startedOn, item.endedOn, item.isCurrent, locale, t('current'))}</p>
                        {item.description && <p className="mb-0 mt-3 whitespace-pre-line text-sm leading-6 text-muted-foreground">{item.description}</p>}
                      </div>
                    </CardContent></Card>
                  )) : <Card className="rounded-xl border-dashed shadow-none"><CardContent className="p-5 text-sm text-muted-foreground">{t('noExperience')}</CardContent></Card>}
                </div>
              </section>

              <section aria-labelledby="candidate-education" className="space-y-3">
                <h2 id="candidate-education" className="text-lg font-semibold text-foreground">{t('education')}</h2>
                <div className="space-y-3">
                  {candidate.education.length ? candidate.education.map((item) => (
                    <Card key={item.id} className="rounded-xl border-border shadow-none"><CardContent className="flex gap-3 p-5 sm:p-6">
                      <div aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><GraduationCap className="size-5" /></div>
                      <div className="min-w-0 flex-1">
                        <h3 className="m-0 font-semibold text-foreground">{item.institution}</h3>
                        {(item.degree || item.fieldOfStudy) && <p className="mt-1 text-sm text-muted-foreground">{[item.degree, item.fieldOfStudy].filter(Boolean).join(' · ')}</p>}
                        {(item.startedOn || item.endedOn) && <p className="mt-1 text-xs text-muted-foreground">{dateRange(item.startedOn, item.endedOn, item.status === 'IN_PROGRESS', locale, t('current'))}</p>}
                        {item.description && <p className="mb-0 mt-3 whitespace-pre-line text-sm leading-6 text-muted-foreground">{item.description}</p>}
                      </div>
                    </CardContent></Card>
                  )) : <Card className="rounded-xl border-dashed shadow-none"><CardContent className="p-5 text-sm text-muted-foreground">{t('noEducation')}</CardContent></Card>}
                </div>
              </section>
            </div>

            <aside className="space-y-7 lg:sticky lg:top-6">
              <section aria-labelledby="candidate-portfolio" className="space-y-3">
                <h2 id="candidate-portfolio" className="text-lg font-semibold text-foreground">{t('portfolio')}</h2>
                <div className="space-y-3">
                  {candidate.portfolio.length ? candidate.portfolio.map((item) => {
                    const url = safeExternalUrl(item.url);
                    return <Card key={item.id} className="rounded-xl border-border shadow-none"><CardContent className="p-5 sm:p-6">
                      <h3 className="m-0 font-semibold text-foreground">{item.title}</h3>
                      <p className="mb-0 mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">{item.description}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">{item.skills.map((skill) => <Badge key={skill} variant="outline">{skill}</Badge>)}</div>
                      {url && <a href={url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">{locale === 'vi' ? 'Xem sản phẩm' : 'View work'}<ExternalLink aria-hidden="true" className="size-3.5" /></a>}
                    </CardContent></Card>;
                  }) : <Card className="rounded-xl border-dashed shadow-none"><CardContent className="p-5 text-sm text-muted-foreground">{t('noPortfolio')}</CardContent></Card>}
                </div>
              </section>

              <section aria-labelledby="candidate-credentials" className="space-y-3">
                <h2 id="candidate-credentials" className="text-lg font-semibold text-foreground">{t('credentials')}</h2>
                <div className="space-y-3">
                  {candidate.credentials.length ? candidate.credentials.map((item) => {
                    const url = safeExternalUrl(item.credentialUrl);
                    return <Card key={item.id} className="rounded-xl border-border shadow-none"><CardContent className="p-5">
                      <h3 className="m-0 flex flex-wrap items-center gap-1.5 font-semibold text-foreground">{item.name}{item.verificationStatus === 'VERIFIED' && <BadgeCheck aria-label={t('verified')} className="size-4 text-primary" />}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{item.issuer}</p>
                      {(item.issuedOn || item.expiresOn) && <p className="mt-2 text-xs text-muted-foreground">{formatDate(item.issuedOn, locale)}{item.expiresOn ? ` – ${formatDate(item.expiresOn, locale)}` : ''}</p>}
                      {url && <a href={url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">{locale === 'vi' ? 'Xem chứng chỉ' : 'View credential'}<ExternalLink aria-hidden="true" className="size-3.5" /></a>}
                    </CardContent></Card>;
                  }) : <Card className="rounded-xl border-dashed shadow-none"><CardContent className="p-5 text-sm text-muted-foreground">{t('noCredentials')}</CardContent></Card>}
                </div>
              </section>
            </aside>
          </div>

          <section aria-labelledby="candidate-reviews" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="candidate-reviews" className="text-lg font-semibold text-foreground">{t('reviews')}</h2>
              {candidate.rating != null && <p className="m-0 inline-flex items-center gap-1.5 text-sm text-muted-foreground"><Star aria-hidden="true" className="size-4 fill-amber-400 text-amber-500" />{candidate.rating.toFixed(1)} · {candidate.reviewCount} {t('rating')}</p>}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {candidate.reviews.length ? candidate.reviews.map((review) => (
                <Card key={review.contractId} className="rounded-xl border-border shadow-none"><CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div><p className="m-0 font-medium text-foreground">{review.reviewer.displayName}</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(review.createdAt, locale)}</p></div>
                    <span className="inline-flex items-center gap-1 text-sm font-medium"><Star aria-hidden="true" className="size-4 fill-amber-400 text-amber-500" />{review.rating}</span>
                  </div>
                  {review.comment && <p className="mb-0 mt-3 whitespace-pre-line text-sm leading-6 text-muted-foreground">{review.comment}</p>}
                </CardContent></Card>
              )) : <Card className="rounded-xl border-dashed shadow-none md:col-span-2"><CardContent className="p-5 text-sm text-muted-foreground">{t('noReviews')}</CardContent></Card>}
            </div>
          </section>

          <div className="flex justify-end"><Link href={`${localePrefix}/jobs`} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">{jobsT('browseAll')}<ArrowUpRight aria-hidden="true" className="size-4" /></Link></div>
        </div>
      </main>
    </>
  );
}
