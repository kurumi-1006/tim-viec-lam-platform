'use client';

import { ArrowDownRight, ArrowUpRight, BriefcaseBusiness, CalendarClock, FileText, Pencil, UsersRound } from 'lucide-react';
import { ApplicationActivityChart } from '@/components/application-activity-chart';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Job } from '@/features/jobs/types/job';
import type { EmployerApplication, EmployerInterview, EmployerTab } from './employer-workspace';

type UpcomingInterview = { application: EmployerApplication; interview: EmployerInterview };
type FormatterProps = {
  categoryLabel: (category: Job['category'], en: boolean) => string;
  salaryLabel: (job: Job, en: boolean) => string;
  statusLabel: (status: string, en: boolean) => string;
  statusVariant: (status: string) => 'default' | 'secondary' | 'destructive' | 'outline';
  dateLabel: (value: string | undefined, locale: string) => string;
};

type Props = FormatterProps & {
  en: boolean;
  locale: string;
  jobs: Job[];
  openJobs: Job[];
  draftJobs: Job[];
  reviewCount: number;
  upcomingInterviews: UpcomingInterview[];
  overviewApplications: EmployerApplication[];
  latestApplications: EmployerApplication[];
  pipeline: { status: string; label: string }[];
  onNavigate: (tab: EmployerTab) => void;
  selectJob: (id: string) => void;
  openEditJob: (job: Job) => void;
};

function MetricCard({ title, value, detail, icon: Icon }: {
  title: string;
  value: number | string;
  detail: string;
  icon: typeof BriefcaseBusiness;
}) {
  return (
    <Card className="gap-0 rounded-xl py-0 shadow-none">
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="m-0 text-sm text-muted-foreground">{title}</p>
          <p className="mb-1 mt-3 text-3xl font-semibold tracking-tight text-foreground">{value}</p>
          <p className="m-0 text-xs text-muted-foreground">{detail}</p>
        </div>
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <Icon aria-hidden="true" className="size-5" />
        </span>
      </CardContent>
    </Card>
  );
}

export function EmployerOverviewPanel({
  en, locale, jobs, openJobs, draftJobs, reviewCount, upcomingInterviews,
  overviewApplications, latestApplications, pipeline, onNavigate, selectJob,
  openEditJob, categoryLabel, salaryLabel, statusLabel, statusVariant, dateLabel,
}: Props) {
  return (
    <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              title={en ? 'Open opportunities' : 'Cơ hội đang mở'}
              value={openJobs.length}
              detail={
                en
                  ? 'Jobs and freelance projects'
                  : 'Việc làm và dự án freelance'
              }
              icon={BriefcaseBusiness}
            />
            <MetricCard
              title={en ? 'Needs review' : 'Hồ sơ cần xem'}
              value={reviewCount}
              detail={en
                ? 'Across up to four recent employment listings'
                : 'Tối đa 4 tin tuyển dụng gần đây'}
              icon={UsersRound}
            />
            <MetricCard
              title={en ? 'Upcoming interviews' : 'Phỏng vấn sắp tới'}
              value={upcomingInterviews.length}
              detail={en
                ? 'For up to four recent employment listings'
                : 'Theo dõi tối đa 4 tin tuyển dụng gần đây'}
              icon={CalendarClock}
            />
            <MetricCard
              title={en ? 'Draft postings' : 'Tin đang soạn'}
              value={draftJobs.length}
              detail={en ? 'Not published yet' : 'Chưa được đăng'}
              icon={FileText}
            />
          </div>
          <ApplicationActivityChart
            applications={overviewApplications}
            description={en
              ? 'Applications received during the last seven days across up to four recent employment listings.'
              : 'Hồ sơ nhận được trong bảy ngày gần đây từ tối đa 4 tin tuyển dụng gần đây.'}
          />
          <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
            <Card className="rounded-xl shadow-none">
              <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
                <div>
                  <CardTitle className="text-base">
                    {en ? 'Recent opportunities' : 'Cơ hội gần đây'}
                  </CardTitle>
                  <CardDescription>
                    {en
                      ? 'The current state of each job or freelance project.'
                      : 'Trạng thái các tin tuyển dụng và dự án freelance.'}
                  </CardDescription>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigate('jobs')}
                >
                  {en ? 'View all' : 'Xem tất cả'}
                  <ArrowUpRight aria-hidden="true" data-icon="inline-end" />
                </Button>
              </CardHeader>
              <CardContent className="space-y-1">
                {jobs
                  .filter((job) =>
                    ['OPEN', 'DRAFT', 'PAUSED'].includes(job.status),
                  )
                  .slice(0, 4)
                  .map((job) => (
                    <div
                      key={job.id}
                      className="flex flex-col gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="m-0 truncate font-medium text-foreground">
                          {job.title}
                        </p>
                        <p className="mb-0 mt-1 text-sm text-muted-foreground">
                          {categoryLabel(job.category, en)} ·{' '}
                          {job.location ||
                            (en
                              ? 'Location not specified'
                              : 'Chưa nêu địa điểm')}{' '}
                          · {salaryLabel(job, en)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge variant={statusVariant(job.status)}>
                          {statusLabel(job.status, en)}
                        </Badge>
                        {['OPEN', 'DRAFT'].includes(job.status) && (
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={
                              en ? `Edit ${job.title}` : `Sửa ${job.title}`
                            }
                            onClick={() => openEditJob(job)}
                          >
                            <Pencil aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                {!jobs.some((job) =>
                  ['OPEN', 'DRAFT', 'PAUSED'].includes(job.status),
                ) && (
                  <p className="m-0 py-8 text-center text-sm text-muted-foreground">
                    {en ? 'No job postings yet.' : 'Chưa có cơ hội nào.'}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card className="rounded-xl shadow-none">
              <CardHeader>
                <CardTitle className="text-base">
                  {en ? 'Hiring pipeline' : 'Tiến độ tuyển dụng'}
                </CardTitle>
                <CardDescription>
                  {en
                      ? 'Candidates by stage across up to four recent employment listings.'
                      : 'Hồ sơ theo từng bước xử lý trong tối đa 4 tin tuyển dụng gần đây.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-1">
                {pipeline.map(({ status, label }) => {
                  const count = overviewApplications.filter(
                    (application) => application.status === status,
                  ).length;
                  return (
                    <button
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted/60"
                      key={status}
                      onClick={() => onNavigate('applications')}
                      type="button"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="size-2 shrink-0 rounded-full bg-primary/70" />
                        <span className="truncate text-sm text-foreground">
                          {label}
                        </span>
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-foreground">
                        {count}
                      </span>
                    </button>
                  );
                })}
                <Button
                  className="mt-2 w-full"
                  variant="outline"
                  onClick={() => onNavigate('applications')}
                >
                  {en ? 'Review candidates' : 'Xem hồ sơ ứng tuyển'}
                  <ArrowDownRight aria-hidden="true" data-icon="inline-end" />
                </Button>
              </CardContent>
            </Card>
          </div>
          <div className="grid items-start gap-4 xl:grid-cols-[1.2fr_0.8fr]">
            <Card className="rounded-xl shadow-none">
              <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                <div>
                  <CardTitle className="text-base">
                    {en ? 'Latest candidates' : 'Ứng viên mới nhất'}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {en
                      ? 'Recent applications across up to four recent employment listings.'
                      : 'Hồ sơ mới nhận từ tối đa 4 tin tuyển dụng gần đây.'}
                  </CardDescription>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigate('applications')}
                >
                  {en ? 'View all' : 'Xem tất cả'}
                  <ArrowUpRight aria-hidden="true" data-icon="inline-end" />
                </Button>
              </CardHeader>
              <CardContent className="divide-y">
                {latestApplications.slice(0, 5).map((application) => (
                  <button
                    key={application.id}
                    className="flex w-full flex-col gap-2 py-3 text-left transition-colors first:pt-0 last:pb-0 hover:bg-muted/40 sm:flex-row sm:items-center sm:gap-4"
                    onClick={() => {
                      selectJob(application.job.id);
                      onNavigate('applications');
                    }}
                    type="button"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {application.applicant.displayName}
                      </span>
                      <span className="mt-1 block truncate text-xs text-muted-foreground">
                        {application.applicantHeadline || application.job.title}{' '}
                        · {application.job.title}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      <Badge variant={statusVariant(application.status)}>
                        {statusLabel(application.status, en)}
                      </Badge>
                      <span className="w-20 text-right text-xs text-muted-foreground">
                        {dateLabel(application.createdAt, locale)}
                      </span>
                    </span>
                  </button>
                ))}
                {!latestApplications.length && (
                  <p className="m-0 py-6 text-sm text-muted-foreground">
                    {en
                      ? 'Applications will appear here when candidates apply.'
                      : 'Hồ sơ sẽ xuất hiện tại đây khi có ứng viên ứng tuyển.'}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card className="rounded-xl shadow-none">
              <CardHeader>
                <CardTitle className="text-base">
                  {en ? 'Upcoming interviews' : 'Lịch phỏng vấn sắp tới'}
                </CardTitle>
                <CardDescription>
                  {en
                    ? 'Scheduled candidate conversations.'
                    : 'Các cuộc trao đổi đã được lên lịch.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {upcomingInterviews
                  .slice(0, 3)
                  .map(({ application, interview }) => (
                    <div
                      key={interview.id}
                      className="flex gap-3 rounded-lg border p-3"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                        <CalendarClock aria-hidden="true" className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="m-0 truncate text-sm font-medium">
                          {application.applicant.displayName}
                        </p>
                        <p className="mb-0 mt-1 truncate text-xs text-muted-foreground">
                          {application.job.title}
                        </p>
                        <p className="mb-0 mt-2 text-xs text-muted-foreground">
                          {dateLabel(interview.startsAt, locale)} ·{' '}
                          {new Intl.DateTimeFormat(
                            locale === 'en' ? 'en-US' : 'vi-VN',
                            { hour: '2-digit', minute: '2-digit' },
                          ).format(new Date(interview.startsAt))}{' '}
                          · {interview.durationMinutes} {en ? 'min' : 'phút'}
                        </p>
                      </div>
                    </div>
                  ))}
                {!upcomingInterviews.length && (
                  <div className="rounded-lg border border-dashed px-4 py-8 text-center">
                    <CalendarClock
                      className="mx-auto size-5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <p className="mb-0 mt-2 text-sm text-muted-foreground">
                      {en
                        ? 'No interviews scheduled yet.'
                        : 'Chưa có lịch phỏng vấn.'}
                    </p>
                  </div>
                )}
                <Button
                  className="w-full"
                  variant="outline"
                  onClick={() => onNavigate('applications')}
                >
                  {en ? 'Review applications' : 'Xem hồ sơ ứng tuyển'}
                  <ArrowDownRight aria-hidden="true" data-icon="inline-end" />
                </Button>
              </CardContent>
            </Card>
          </div>
            </>
  );
}
