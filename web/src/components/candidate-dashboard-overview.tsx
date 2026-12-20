'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { statusLabel } from '@/lib/status-labels';
import {
  ArrowRight,
  Bookmark,
  BriefcaseBusiness,
  Check,
  CircleUserRound,
  FileText,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';

type CandidateProfile = {
  id?: string;
  headline?: string;
  bio?: string;
  location?: string | null;
  skills?: { skill: { name: string } }[];
  resumes?: { id: string; fileName: string }[];
};

type CandidateApplication = {
  id: string;
  status: string;
  createdAt: string;
  job?: {
    id: string;
    title: string;
    client?: { companyName?: string };
  };
};

type SavedOpportunity = {
  job: { id: string };
};

type ContractSummary = { id: string; status: string };
type ApiPage<T> = { items?: T[] } | T[];
type Request = <T>(path: string) => Promise<T>;

function responseItems<T>(response: ApiPage<T>): T[] {
  return Array.isArray(response) ? response : (response.items ?? []);
}

function statusVariant(
  status: string,
): 'default' | 'secondary' | 'outline' | 'destructive' {
  if (status === 'INTERVIEW' || status === 'OFFERED' || status === 'HIRED') {
    return 'default';
  }
  if (status === 'REJECTED' || status === 'WITHDRAWN') return 'outline';
  return 'secondary';
}

function Metric({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof BriefcaseBusiness;
  label: string;
  value: string | number;
  detail: string;
}) {
  return (
    <Card className="gap-0 rounded-xl py-0 shadow-none">
      <CardContent className="flex items-start justify-between gap-4 p-5">
        <div className="min-w-0">
          <p className="m-0 text-sm text-muted-foreground">{label}</p>
          <p className="mb-1 mt-3 text-3xl font-semibold tracking-tight text-foreground">
            {value}
          </p>
          <p className="m-0 text-xs text-muted-foreground">{detail}</p>
        </div>
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <Icon aria-hidden="true" className="size-5" />
        </span>
      </CardContent>
    </Card>
  );
}

export function CandidateDashboardOverview({
  displayName,
  profile,
  request,
  onNavigate,
}: {
  displayName: string;
  profile?: CandidateProfile;
  request: Request;
  onNavigate: (tab: string) => void;
}) {
  const locale = useLocale();
  const en = locale === 'en';
  const [applications, setApplications] = useState<CandidateApplication[]>([]);
  const [savedCount, setSavedCount] = useState(0);
  const [contractCount, setContractCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);
  const [failed, setFailed] = useState({ applications: false, saved: false, contracts: false });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [applicationResult, savedResult, contractResult] =
        await Promise.allSettled([
          request<ApiPage<CandidateApplication>>('/applications/mine?limit=5'),
          request<ApiPage<SavedOpportunity>>('/jobs/saved?limit=100'),
          request<ApiPage<ContractSummary>>('/contracts?limit=100'),
        ]);
      if (cancelled) return;
      if (applicationResult.status === 'fulfilled') {
        setApplications(responseItems(applicationResult.value));
      }
      if (savedResult.status === 'fulfilled') {
        setSavedCount(responseItems(savedResult.value).length);
      }
      if (contractResult.status === 'fulfilled') {
        setContractCount(
          responseItems(contractResult.value).filter(
            (contract) => !['COMPLETED', 'CANCELLED'].includes(contract.status),
          ).length,
        );
      }
      setFailed({
        applications: applicationResult.status === 'rejected',
        saved: savedResult.status === 'rejected',
        contracts: contractResult.status === 'rejected',
      });
      setLoading(false);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [request, retryCount]);

  const hasFailedSections = failed.applications || failed.saved || failed.contracts;

  const profileSteps = useMemo(
    () => [
      Boolean(profile?.headline?.trim()),
      Boolean(profile?.bio?.trim()),
      Boolean(profile?.location?.trim()),
      Boolean(profile?.skills?.length),
      Boolean(profile?.resumes?.length),
    ],
    [profile],
  );
  const completeSteps = profileSteps.filter(Boolean).length;
  const profilePercent = Math.round((completeSteps / profileSteps.length) * 100);

  const name = displayName || (en ? 'there' : 'bạn');
  const dateFormat = new Intl.DateTimeFormat(en ? 'en-US' : 'vi-VN', {
    day: 'numeric',
    month: 'short',
  });
  const activity = useMemo(() => {
    const dayFormatter = new Intl.DateTimeFormat(en ? 'en-US' : 'vi-VN', {
      weekday: 'short',
    });
    const today = new Date();
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - index));
      const dateKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      const applicationsSent = applications.filter((application) => {
        const appliedAt = new Date(application.createdAt);
        return `${appliedAt.getFullYear()}-${appliedAt.getMonth()}-${appliedAt.getDate()}` === dateKey;
      }).length;
      return { day: dayFormatter.format(date), applications: applicationsSent };
    });
  }, [applications, en]);
  const activeApplications = applications.filter(
    (application) => !['REJECTED', 'WITHDRAWN', 'HIRED'].includes(application.status),
  ).length;
  const interviewCount = applications.filter(
    (application) => application.status === 'INTERVIEW',
  ).length;

  return (
    <section className="space-y-4" aria-label={en ? 'Candidate overview' : 'Tổng quan ứng viên'}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1 text-sm text-muted-foreground">
            {en ? 'Candidate workspace' : 'Không gian ứng viên'}
          </p>
          <h1 className="m-0 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {en ? `Welcome back, ${name}` : `Chào ${name}`}
          </h1>
          <p className="mb-0 mt-2 text-sm text-muted-foreground">
            {en
              ? 'Keep track of your applications and next steps.'
              : 'Theo dõi hồ sơ ứng tuyển và những việc cần làm tiếp theo.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => onNavigate('profile')} variant="outline">
            {en ? 'Update profile' : 'Cập nhật hồ sơ'}
          </Button>
          {profile?.id && (
            <Button asChild variant="outline">
              <Link href={`${en ? '/en' : ''}/candidates/${encodeURIComponent(profile.id)}`}>
                {en ? 'View public profile' : 'Xem hồ sơ công khai'}
              </Link>
            </Button>
          )}
          <Button asChild>
            <Link href="/jobs">
              {en ? 'Explore jobs' : 'Tìm việc'}
              <ArrowRight aria-hidden="true" data-icon="inline-end" />
            </Link>
          </Button>
        </div>
      </div>

      {hasFailedSections && <div role="alert" className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="m-0 text-sm font-medium text-foreground">{en ? 'Some dashboard information could not be loaded' : 'Một số dữ liệu trên tổng quan chưa tải được'}</p>
          <p className="mb-0 mt-1 text-sm leading-5 text-muted-foreground">{en
            ? `Unavailable sections: ${[failed.applications && 'applications', failed.saved && 'saved jobs', failed.contracts && 'contracts'].filter(Boolean).join(', ')}. Values for those sections are hidden until the service responds.`
            : `Mục chưa tải được: ${[failed.applications && 'đơn ứng tuyển', failed.saved && 'việc đã lưu', failed.contracts && 'hợp đồng'].filter(Boolean).join(', ')}. Số liệu của các mục này được ẩn cho đến khi dịch vụ phản hồi.`}</p>
        </div>
        <Button className="shrink-0" onClick={() => { setLoading(true); setRetryCount((count) => count + 1); }} size="sm" variant="outline" disabled={loading}>
          {loading ? (en ? 'Retrying…' : 'Đang tải lại…') : (en ? 'Retry' : 'Thử lại')}
        </Button>
      </div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          icon={BriefcaseBusiness}
          label={en ? 'Applications in progress' : 'Đơn đang xử lý'}
          value={loading || failed.applications ? '—' : activeApplications}
          detail={en ? 'Open application stages' : 'Chưa kết thúc tuyển dụng'}
        />
        <Metric
          icon={FileText}
          label={en ? 'Interviews' : 'Lịch phỏng vấn'}
          value={loading || failed.applications ? '—' : interviewCount}
          detail={en ? 'Applications at interview stage' : 'Hồ sơ đang ở vòng phỏng vấn'}
        />
        <Metric
          icon={Bookmark}
          label={en ? 'Saved opportunities' : 'Cơ hội đã lưu'}
          value={loading || failed.saved ? '—' : savedCount}
          detail={en ? 'Roles you bookmarked' : 'Vị trí bạn đã đánh dấu'}
        />
        <Metric
          icon={FileText}
          label={en ? 'Active contracts' : 'Hợp đồng đang thực hiện'}
          value={loading || failed.contracts ? '—' : contractCount}
          detail={en ? 'Current freelance work' : 'Công việc freelance hiện tại'}
        />
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
        <Card className="rounded-xl shadow-none">
          <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="text-base">
                {en ? 'Application activity' : 'Hoạt động ứng tuyển'}
              </CardTitle>
              <CardDescription className="mt-1">
                {en
                  ? 'Applications sent during the last seven days.'
                  : 'Số hồ sơ đã gửi trong bảy ngày gần đây.'}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-56 w-full rounded-lg" />
            ) : failed.applications ? (
              <div role="status" className="flex h-56 items-center justify-center rounded-lg border border-dashed px-5 text-center text-sm leading-6 text-muted-foreground">{en ? 'Application activity is unavailable. Retry loading to update this chart.' : 'Chưa xem được hoạt động ứng tuyển. Hãy thử tải lại để cập nhật biểu đồ.'}</div>
            ) : applications.length === 0 ? (
              <div role="status" className="flex h-56 flex-col items-center justify-center rounded-lg border border-dashed px-5 text-center">
                <BriefcaseBusiness aria-hidden="true" className="size-6 text-muted-foreground" />
                <p className="mb-0 mt-3 text-sm font-medium text-foreground">{en ? 'No application activity yet' : 'Chưa có hoạt động ứng tuyển'}</p>
                <p className="mb-0 mt-1 text-sm text-muted-foreground">{en ? 'Your recent applications will appear here.' : 'Các đơn ứng tuyển gần đây sẽ hiển thị tại đây.'}</p>
              </div>
            ) : (
              <ChartContainer
                className="h-56 w-full aspect-auto"
                config={{
                  applications: {
                    label: en ? 'Applications' : 'Hồ sơ',
                    color: 'var(--chart-1)',
                  },
                }}
              >
                <AreaChart data={activity} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tickMargin={8} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={32} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Area
                    dataKey="applications"
                    type="monotone"
                    stroke="var(--color-applications)"
                    fill="var(--color-applications)"
                    fillOpacity={0.14}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ChartContainer>
            )}
          </CardContent>
          <CardHeader className="flex flex-row items-start justify-between gap-3 border-t py-4">
            <div>
              <CardTitle className="text-base">
                {en ? 'Recent applications' : 'Đơn ứng tuyển gần đây'}
              </CardTitle>
              <CardDescription className="mt-1">
                {en ? 'The latest opportunities you applied for.' : 'Những cơ hội bạn vừa gửi hồ sơ.'}
              </CardDescription>
            </div>
            <Button onClick={() => onNavigate('applications')} size="sm" variant="ghost">
              {en ? 'View all' : 'Xem tất cả'}
              <ArrowRight aria-hidden="true" data-icon="inline-end" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-1">
            {loading ? (
              Array.from({ length: 3 }, (_, index) => (
                <div className="flex items-center gap-3 py-3" key={index}>
                  <Skeleton className="size-10 rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
              ))
            ) : failed.applications ? (
              <div role="status" className="rounded-lg border border-dashed px-4 py-8 text-center text-sm leading-6 text-muted-foreground">{en ? 'Applications could not be loaded, so this list is hidden to avoid showing an incorrect empty result.' : 'Chưa tải được đơn ứng tuyển; danh sách được ẩn để tránh hiển thị nhầm là chưa có dữ liệu.'}</div>
            ) : applications.length ? (
              applications.slice(0, 4).map((application) => (
                <button
                  className="flex w-full flex-col gap-3 rounded-lg px-3 py-3 text-left transition-colors hover:bg-muted/60 sm:flex-row sm:items-center"
                  key={application.id}
                  onClick={() => onNavigate('applications')}
                  type="button"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                    <BriefcaseBusiness aria-hidden="true" className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">
                      {application.job?.title ?? (en ? 'Job opportunity' : 'Cơ hội việc làm')}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>{application.job?.client?.companyName ?? (en ? 'Employer' : 'Nhà tuyển dụng')}</span>
                      {application.createdAt && (
                        <span className="inline-flex items-center gap-1">
                          {dateFormat.format(new Date(application.createdAt))}
                        </span>
                      )}
                    </span>
                  </span>
                  <Badge className="w-fit shrink-0" variant={statusVariant(application.status)}>
                    {statusLabel(application.status, en)}
                  </Badge>
                </button>
              ))
            ) : (
              <div className="rounded-lg border border-dashed px-4 py-8 text-center">
                <BriefcaseBusiness aria-hidden="true" className="mx-auto size-6 text-muted-foreground" />
                <p className="mb-0 mt-3 text-sm font-medium text-foreground">
                  {en ? 'No applications yet' : 'Bạn chưa có đơn ứng tuyển'}
                </p>
                <p className="mb-0 mt-1 text-sm text-muted-foreground">
                  {en ? 'Explore open roles to get started.' : 'Khám phá việc làm phù hợp để bắt đầu.'}
                </p>
                <Button asChild className="mt-4" size="sm">
                  <Link href="/jobs">{en ? 'Find a job' : 'Tìm việc làm'}</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4">
        <Card className="rounded-xl shadow-none">
          <CardHeader>
            <CardTitle className="text-base">
              {en ? 'Profile completeness' : 'Mức độ hoàn thiện hồ sơ'}
            </CardTitle>
            <CardDescription>
              {en
                ? `${completeSteps} of ${profileSteps.length} essential details added.`
                : `Đã bổ sung ${completeSteps}/${profileSteps.length} thông tin chính.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className="h-2 overflow-hidden rounded-full bg-muted"
              aria-label={en ? `Profile ${profilePercent}% complete` : `Hồ sơ hoàn thiện ${profilePercent}%`}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={profilePercent}
            >
              <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${profilePercent}%` }} />
            </div>
            <p className="mb-0 mt-3 text-sm text-muted-foreground">
              {profilePercent === 100
                ? en ? 'Your core profile is ready to share.' : 'Hồ sơ cơ bản của bạn đã sẵn sàng.'
                : en ? 'A complete profile helps employers assess your fit.' : 'Hồ sơ đầy đủ giúp nhà tuyển dụng đánh giá mức độ phù hợp.'}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl shadow-none">
          <CardHeader>
            <CardTitle className="text-base">
              {en ? 'Next steps' : 'Việc nên làm tiếp theo'}
            </CardTitle>
            <CardDescription>
              {en
                ? 'Keep your profile and search moving forward.'
                : 'Hoàn thiện hồ sơ và tiếp tục tìm cơ hội phù hợp.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <button
              className="flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50"
              onClick={() => onNavigate('profile')}
              type="button"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                {profilePercent === 100 ? <Check aria-hidden="true" className="size-4" /> : <CircleUserRound aria-hidden="true" className="size-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">
                  {profilePercent === 100
                    ? en ? 'Review your profile' : 'Rà soát hồ sơ'
                    : en ? 'Complete your profile' : 'Hoàn thiện hồ sơ'}
                </span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                  {en ? `${completeSteps} of ${profileSteps.length} profile details added` : `Đã bổ sung ${completeSteps}/${profileSteps.length} thông tin`}
                </span>
              </span>
              <ArrowRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground" />
            </button>
            <button
              className="flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50"
              onClick={() => onNavigate('ai')}
              type="button"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                <Sparkles aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">
                  {en ? 'Plan your skill growth' : 'Lập kế hoạch phát triển kỹ năng'}
                </span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                  {en ? 'Explore learning plans for your target role.' : 'Xem lộ trình học tập phù hợp với công việc mục tiêu.'}
                </span>
              </span>
              <ArrowRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground" />
            </button>
            <Button asChild className="w-full" variant="outline">
              <Link href="/jobs">
                <BriefcaseBusiness aria-hidden="true" data-icon="inline-start" />
                {en ? 'Browse open opportunities' : 'Xem các cơ hội đang tuyển'}
              </Link>
            </Button>
          </CardContent>
        </Card>
        </div>
      </div>
    </section>
  );
}
