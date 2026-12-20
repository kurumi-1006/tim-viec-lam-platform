'use client';

import { useAuthDialog } from '@/components/auth-dialog-provider';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { authClient } from '@/lib/auth-client';
import { ApiError, clientApi } from '@/lib/client-api';
import { localizedPath } from '@/lib/seo';
import { JobVisual } from '@/components/job-visual';
import type { Job } from '@/features/jobs/types/job';
import { ArrowUpRight, LoaderCircle, RefreshCw, Sparkles, Target } from 'lucide-react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

type Recommendation = {
  job: Job;
  score: number;
  reason: string;
  matchedSkills: string[];
};

type ConsentState = {
  consented?: boolean;
  consentedAt?: string | null;
  revokedAt?: string | null;
} | null;

type ProfileState = {
  activeMode?: 'CLIENT' | 'FREELANCER' | string;
  freelancer?: { id?: string } | null;
};

type RecommendationState = {
  items: Recommendation[];
  source: 'deepseek' | 'system' | string;
  rationale?: string;
};

type ViewState = 'loading' | 'signed-out' | 'consent' | 'employer' | 'profile' | 'ready' | 'empty' | 'error';

export function JobMatchFeed() {
  const locale = useLocale();
  const en = locale === 'en';
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const userId = session?.user?.id;
  const { openAuth } = useAuthDialog();
  const [view, setView] = useState<ViewState>('loading');
  const [items, setItems] = useState<Recommendation[]>([]);
  const [source, setSource] = useState<'deepseek' | 'system' | string>('system');
  const [rationale, setRationale] = useState('');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadRecommendations = useCallback(async (signal?: AbortSignal) => {
    if (!userId) {
      setView('signed-out');
      return;
    }

    setRefreshing(true);
    setError('');
    try {
      const [consent, profile] = await Promise.all([
        clientApi<ConsentState>('/ai/consent', { signal }),
        clientApi<ProfileState>('/profiles/me', { signal }),
      ]);
      if (signal?.aborted) return;
      if (profile.activeMode === 'CLIENT') {
        setView('employer');
        return;
      }
      if (!profile.freelancer) {
        setView('profile');
        return;
      }
      if (!consent?.consented) {
        setView('consent');
        return;
      }

      const result = await clientApi<RecommendationState>(
        `/ai/jobs/recommendations?locale=${en ? 'en' : 'vi'}`,
        { signal },
      );
      if (signal?.aborted) return;
      setItems(result.items ?? []);
      setSource(result.source ?? 'system');
      setRationale(result.rationale ?? '');
      setView(result.items?.length ? 'ready' : 'empty');
    } catch (cause) {
      if (signal?.aborted) return;
      if (cause instanceof ApiError && cause.status === 401) {
        setView('signed-out');
      } else {
        setError(cause instanceof Error ? cause.message : (en ? 'Recommendations are temporarily unavailable.' : 'Chưa thể tải gợi ý việc làm lúc này.'));
        setView('error');
      }
    } finally {
      if (!signal?.aborted) setRefreshing(false);
    }
  }, [en, userId]);

  useEffect(() => {
    if (sessionPending) return;
    const controller = new AbortController();
    // A consent check happens before the recommendations endpoint can send profile data to AI.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadRecommendations(controller.signal);
    return () => controller.abort();
  }, [loadRecommendations, sessionPending]);

  const copy = en ? {
    title: 'Matched to your skills',
    subtitle: 'Open jobs and projects ranked against the skills and career direction in your profile.',
    privacy: 'DeepSeek only processes your profile for these suggestions after you enable AI consent. You can revoke it at any time.',
    signIn: 'Sign in to see matches',
    enable: 'Review AI consent',
    switchMode: 'Open workspace',
    employer: 'Switch to candidate mode in your workspace to see personalized matches.',
    completeProfile: 'Complete your profile',
    profile: 'Add your skills and career details so Tìm Việc Làm can compare your profile with open roles.',
    unavailable: 'Recommendations are temporarily unavailable.',
    retry: 'Try again',
    empty: 'No close matches yet. Add skills or experience to your profile and check again.',
    openProfile: 'Update profile',
    matched: 'Matched skills',
    ai: 'DeepSeek ranking',
    system: 'Profile skill ranking',
    view: 'View job',
    score: 'match',
    noSkills: 'Review your profile to improve matching.',
  } : {
    title: 'Việc làm khớp với kỹ năng',
    subtitle: 'Việc làm và dự án đang mở được xếp hạng theo kỹ năng và định hướng nghề nghiệp trong hồ sơ của bạn.',
    privacy: 'DeepSeek chỉ xử lý hồ sơ để gợi ý việc sau khi bạn bật quyền sử dụng AI. Bạn có thể thu hồi quyền bất cứ lúc nào.',
    signIn: 'Đăng nhập để xem việc phù hợp',
    enable: 'Xem quyền sử dụng AI',
    switchMode: 'Mở không gian làm việc',
    employer: 'Chuyển sang chế độ ứng viên trong không gian làm việc để xem gợi ý việc làm cá nhân hóa.',
    completeProfile: 'Hoàn thiện hồ sơ',
    profile: 'Bổ sung kỹ năng và thông tin nghề nghiệp để Tìm Việc Làm đối chiếu hồ sơ với các vị trí đang tuyển.',
    unavailable: 'Chưa thể tải gợi ý việc làm lúc này.',
    retry: 'Thử lại',
    empty: 'Chưa có vị trí khớp rõ ràng. Hãy bổ sung kỹ năng hoặc kinh nghiệm vào hồ sơ rồi thử lại.',
    openProfile: 'Cập nhật hồ sơ',
    matched: 'Kỹ năng trùng khớp',
    ai: 'DeepSeek xếp hạng',
    system: 'Đối chiếu kỹ năng hồ sơ',
    view: 'Xem việc',
    score: 'phù hợp',
    noSkills: 'Rà soát hồ sơ để cải thiện kết quả gợi ý.',
  };

  if (sessionPending) return <RecommendationSkeleton en={en} />;

  if (view === 'loading') return <RecommendationSkeleton en={en} />;

  return (
    <Card className="overflow-hidden rounded-lg border-border shadow-none">
      <CardHeader className="gap-3 border-b bg-primary/[0.035] px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"><Target aria-hidden="true" className="size-5" /></span>
            <div className="space-y-1">
              <h2 className="flex flex-wrap items-center gap-2 text-base leading-none font-semibold">
                {copy.title}
                {view === 'ready' && <Badge variant="secondary" className="gap-1 font-normal"><Sparkles aria-hidden="true" className="size-3.5" />{source === 'deepseek' ? copy.ai : copy.system}</Badge>}
              </h2>
              <CardDescription className="max-w-2xl leading-5">{copy.subtitle}</CardDescription>
            </div>
          </div>
          {view === 'ready' && <Button variant="outline" size="sm" onClick={() => void loadRecommendations()} disabled={refreshing} className="sm:shrink-0">
            {refreshing ? <LoaderCircle className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            {en ? 'Refresh matches' : 'Làm mới gợi ý'}
          </Button>}
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-5 sm:p-6">
        {view === 'signed-out' && <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{en ? 'Sign in and complete your skills profile to see open roles selected for you.' : 'Đăng nhập và hoàn thiện hồ sơ kỹ năng để xem các vị trí đang tuyển phù hợp với bạn.'}</p>
          <Button onClick={() => openAuth()} className="shrink-0">{copy.signIn}<ArrowUpRight aria-hidden="true" className="size-4" /></Button>
        </div>}

        {view === 'consent' && <div className="space-y-3">
          <p className="text-sm text-muted-foreground">{copy.privacy}</p>
          <Link href={localizedPath(locale, '/dashboard?tab=ai')} className={buttonVariants({ variant: 'outline', size: 'sm' })}>{copy.enable}<ArrowUpRight aria-hidden="true" className="size-4" /></Link>
        </div>}

        {view === 'employer' && <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{copy.employer}</p>
          <Link href={localizedPath(locale, '/dashboard?tab=overview')} className={buttonVariants({ variant: 'outline', size: 'sm' })}>{copy.switchMode}<ArrowUpRight aria-hidden="true" className="size-4" /></Link>
        </div>}

        {view === 'profile' && <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{copy.profile}</p>
          <Link href={localizedPath(locale, '/dashboard?tab=profile')} className={buttonVariants({ variant: 'outline', size: 'sm' })}>{copy.completeProfile}<ArrowUpRight aria-hidden="true" className="size-4" /></Link>
        </div>}

        {view === 'error' && <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{error || copy.unavailable}</p>
          <Button variant="outline" size="sm" onClick={() => void loadRecommendations()} disabled={refreshing}>
            {refreshing ? <LoaderCircle className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}{copy.retry}
          </Button>
        </div>}

        {view === 'empty' && <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{copy.empty}</p>
          <Link href="/dashboard?tab=profile" className={buttonVariants({ variant: 'outline', size: 'sm' })}>{copy.openProfile}<ArrowUpRight aria-hidden="true" className="size-4" /></Link>
        </div>}

        {view === 'ready' && <>
          <div className="grid gap-3 md:grid-cols-2">
            {items.slice(0, 4).map(({ job, score, reason, matchedSkills }) => (
              <article key={job.id} className="min-w-0 rounded-md border border-border bg-card p-4 transition-colors hover:border-primary/35">
                <div className="flex items-start gap-3">
                  <JobVisual
                    jobId={job.id}
                    companyName={job.organization?.name ?? job.client?.companyName ?? (en ? 'Employer' : 'Nhà tuyển dụng')}
                    title={job.title}
                    className="size-9 rounded-md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="line-clamp-2 font-semibold leading-5 text-foreground">{job.title}</h3>
                        <p className="mt-1 truncate text-sm text-muted-foreground">{job.organization?.name ?? job.client?.companyName ?? (en ? 'Employer' : 'Nhà tuyển dụng')}</p>
                      </div>
                      <span className="shrink-0 rounded-md bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">{score}% <span className="font-normal">{copy.score}</span></span>
                    </div>
                    {(matchedSkills ?? []).length > 0 ? <div className="mt-3 space-y-1.5">
                      <p className="text-xs font-medium text-muted-foreground">{copy.matched}</p>
                      <div className="flex flex-wrap gap-1.5">{(matchedSkills ?? []).slice(0, 5).map((skill) => <Badge key={skill} variant="secondary" className="font-normal">{skill}</Badge>)}</div>
                    </div> : <p className="mt-3 text-xs text-muted-foreground">{copy.noSkills}</p>}
                    <p className="mt-3 line-clamp-2 text-sm leading-5 text-muted-foreground">{reason}</p>
                    <Link href={localizedPath(locale, `/jobs/${job.id}`)} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">{copy.view}<ArrowUpRight aria-hidden="true" className="size-4" /></Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {rationale && <p className="text-xs leading-5 text-muted-foreground">{rationale}</p>}
        </>}
      </CardContent>
    </Card>
  );
}

function RecommendationSkeleton({ en }: { en: boolean }) {
  return (
    <Card
      role="status"
      aria-label={en ? 'Loading job recommendations' : 'Đang tải gợi ý việc làm'}
      className="rounded-lg border-border shadow-none"
    >
      <CardHeader className="flex-row items-center gap-3">
        <Skeleton className="size-10 shrink-0 rounded-md" />
        <div className="flex-1 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-full max-w-lg" /></div>
      </CardHeader>
      <CardContent className="grid gap-3 pb-5 sm:grid-cols-2"><Skeleton className="h-28 rounded-md" /><Skeleton className="h-28 rounded-md" /></CardContent>
    </Card>
  );
}
