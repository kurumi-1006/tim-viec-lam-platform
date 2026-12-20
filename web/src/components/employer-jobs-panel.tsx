'use client';

import { BriefcaseBusiness, MapPin, Pause, Pencil, Play, Plus, Search, UsersRound } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Job } from '@/features/jobs/types/job';
import type { EmployerTab } from './employer-workspace';

type Props = {
  en: boolean;
  locale: string;
  jobs: Job[];
  employmentJobs: Job[];
  freelanceJobs: Job[];
  filteredJobs: Job[];
  jobsLoading: boolean;
  search: string;
  setSearch: (value: string) => void;
  jobStatusFilter: string;
  setJobStatusFilter: (value: string) => void;
  busyId: string;
  openCreateJob: () => void;
  onNavigate: (tab: EmployerTab | 'proposals') => void;
  selectJob: (id: string) => void;
  openEditJob: (job: Job) => void;
  publishJob: (job: Job) => Promise<void>;
  changeAvailability: (job: Job, action: 'pause' | 'resume') => Promise<void>;
  cancelJob: (job: Job) => void;
  categoryLabel: (category: Job['category'], en: boolean) => string;
  salaryLabel: (job: Job, en: boolean) => string;
  statusLabel: (status: string, en: boolean) => string;
  statusVariant: (status: string) => 'default' | 'secondary' | 'destructive' | 'outline';
  dateLabel: (value: string | undefined, locale: string) => string;
};

export function EmployerJobsPanel({
  en, locale, jobs, employmentJobs, freelanceJobs, filteredJobs, jobsLoading,
  search, setSearch, jobStatusFilter, setJobStatusFilter, busyId, openCreateJob, onNavigate,
  selectJob, openEditJob, publishJob, changeAvailability, cancelJob,
  categoryLabel, salaryLabel, statusLabel, statusVariant, dateLabel,
}: Props) {
  return (<Card className="rounded-lg shadow-none">
          <CardHeader className="gap-4">
            <div>
              <CardTitle className="text-base">
                {en
                  ? 'Jobs and freelance projects'
                  : 'Việc làm và dự án freelance'}
              </CardTitle>
              <CardDescription>
                {en
                  ? `${jobs.length} opportunities · ${employmentJobs.length} jobs · ${freelanceJobs.length} freelance projects`
                  : `${jobs.length} cơ hội · ${employmentJobs.length} việc làm · ${freelanceJobs.length} dự án freelance`}
              </CardDescription>
            </div>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem]">
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  className="pl-9"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={
                    en
                      ? 'Search by title, skill or location'
                      : 'Tìm theo vị trí, kỹ năng hoặc địa điểm'
                  }
                />
              </div>
              <Select
                value={jobStatusFilter}
                onValueChange={(value) => setJobStatusFilter(value ?? 'ALL')}
              >
                <SelectTrigger
                  aria-label={`${jobStatusFilter === 'ALL' ? (en ? 'All statuses' : 'Mọi trạng thái') : statusLabel(jobStatusFilter, en)} — ${en ? 'filter jobs by status' : 'lọc tin theo trạng thái'}`}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">
                    {en ? 'All statuses' : 'Mọi trạng thái'}
                  </SelectItem>
                  {[
                    'OPEN',
                    'DRAFT',
                    'PAUSED',
                    'CLOSED',
                    'CANCELLED',
                    'EXPIRED',
                  ].map((status) => (
                    <SelectItem key={status} value={status}>
                      {statusLabel(status, en)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {jobsLoading && (
              <p className="m-0 py-8 text-center text-sm text-muted-foreground">
                {en ? 'Loading job postings…' : 'Đang tải tin tuyển dụng…'}
              </p>
            )}
            {!jobsLoading &&
              filteredJobs.map((job) => (
                <article
                  key={job.id}
                  className="flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="m-0 text-base font-semibold text-foreground">
                        {job.title}
                      </h3>
                      <Badge variant="outline">
                        {categoryLabel(job.category, en)}
                      </Badge>
                      <Badge variant={statusVariant(job.status)}>
                        {statusLabel(job.status, en)}
                      </Badge>
                    </div>
                    <p className="mb-0 mt-2 line-clamp-2 text-sm text-muted-foreground">
                      {job.description}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <MapPin aria-hidden="true" className="size-3.5" />
                        {job.location ||
                          (en ? 'Location not specified' : 'Chưa nêu địa điểm')}
                        {job.isRemote
                          ? ` · ${en ? 'Remote' : 'Làm từ xa'}`
                          : ''}
                      </span>
                      <span>{salaryLabel(job, en)}</span>
                      <span>
                        {en ? 'Updated' : 'Cập nhật'}{' '}
                        {dateLabel(job.createdAt, locale)}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {job.skills?.slice(0, 5).map((skill, index) =>
                        skill.skill?.name ? (
                          <Badge key={`${job.id}-${index}`} variant="secondary">
                            {skill.skill.name}
                          </Badge>
                        ) : null,
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    {job.status === 'OPEN' && job.category !== 'FREELANCE' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          selectJob(job.id);
                          onNavigate('applications');
                        }}
                      >
                        <UsersRound
                          aria-hidden="true"
                          data-icon="inline-start"
                        />
                        {en ? 'Candidates' : 'Ứng viên'}
                      </Button>
                    )}
                    {job.status === 'OPEN' && job.category === 'FREELANCE' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onNavigate('proposals')}
                      >
                        <UsersRound
                          aria-hidden="true"
                          data-icon="inline-start"
                        />
                        {en ? 'Proposals' : 'Đề xuất'}
                      </Button>
                    )}
                    {(job.status === 'DRAFT' || job.status === 'OPEN') && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === job.id}
                        onClick={() => openEditJob(job)}
                      >
                        <Pencil aria-hidden="true" data-icon="inline-start" />
                        {en ? 'Edit' : 'Sửa'}
                      </Button>
                    )}
                    {job.status === 'DRAFT' && (
                      <Button
                        size="sm"
                        disabled={busyId === job.id}
                        onClick={() => void publishJob(job)}
                      >
                        {en ? 'Publish' : 'Đăng tin'}
                      </Button>
                    )}
                    {job.status === 'OPEN' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === job.id}
                        onClick={() => void changeAvailability(job, 'pause')}
                      >
                        <Pause aria-hidden="true" data-icon="inline-start" />
                        {en ? 'Pause' : 'Tạm dừng'}
                      </Button>
                    )}
                    {job.status === 'PAUSED' && (
                      <Button
                        size="sm"
                        disabled={busyId === job.id}
                        onClick={() => void changeAvailability(job, 'resume')}
                      >
                        <Play aria-hidden="true" data-icon="inline-start" />
                        {en ? 'Resume' : 'Mở lại'}
                      </Button>
                    )}
                    {['DRAFT', 'OPEN', 'PAUSED'].includes(job.status) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId === job.id}
                        onClick={() => void cancelJob(job)}
                      >
                        {en ? 'Close' : 'Đóng tin'}
                      </Button>
                    )}
                    {job.status === 'OPEN' && (
                        <Button asChild size="sm" variant="ghost">
                          <Link href={`/jobs/${job.id}`} target="_blank">
                            {en ? 'Public page' : 'Trang công khai'}
                          </Link>
                        </Button>
                    )}
                  </div>
                </article>
              ))}
            {!jobsLoading && !filteredJobs.length && (
              <div className="rounded-md border border-dashed px-4 py-10 text-center">
                <BriefcaseBusiness
                  aria-hidden="true"
                  className="mx-auto size-6 text-muted-foreground"
                />
                <p className="mb-0 mt-3 font-medium">
                  {jobs.length
                    ? en
                      ? 'No opportunities match these filters.'
                      : 'Không có cơ hội phù hợp bộ lọc.'
                    : en
                      ? 'Start with your first opportunity.'
                      : 'Bắt đầu bằng cơ hội đầu tiên.'}
                </p>
                <p className="mb-0 mt-1 text-sm text-muted-foreground">
                  {en
                    ? 'Create an employment listing or freelance project, then publish it when the details are ready.'
                    : 'Tạo tin tuyển dụng hoặc dự án freelance, rồi đăng khi thông tin đã sẵn sàng.'}
                </p>
                {!jobs.length && (
                  <Button className="mt-4" onClick={openCreateJob}>
                    <Plus aria-hidden="true" data-icon="inline-start" />
                    {en ? 'Create an opportunity' : 'Tạo cơ hội'}
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>  );
}
