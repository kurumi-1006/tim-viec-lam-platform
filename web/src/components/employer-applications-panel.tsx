'use client';

import Link from 'next/link';
import { ArrowUpRight, CalendarClock, Clock3, FileText, Plus, UsersRound } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Job } from '@/features/jobs/types/job';
import type { EmployerApplication, EmployerTab } from './employer-workspace';

type Props = {
  en: boolean;
  locale: string;
  employmentJobs: Job[];
  activeJobId: string;
  applications: EmployerApplication[];
  applicationsForJob: EmployerApplication[];
  filteredApplications: EmployerApplication[];
  applicationsLoading: boolean;
  selectedJob?: Job;
  applicationStatusFilter: string;
  setApplicationStatusFilter: (value: string) => void;
  busyId: string;
  onNavigate: (tab: EmployerTab) => void;
  selectJob: (id: string) => void;
  onUpdateApplication: (application: EmployerApplication, status: string) => Promise<void>;
  onScheduleInterview: (application: EmployerApplication) => void;
  statusLabel: (status: string, en: boolean) => string;
  statusVariant: (status: string) => 'default' | 'secondary' | 'destructive' | 'outline';
  dateLabel: (value: string | undefined, locale: string) => string;
};

const employerStatuses = ['REVIEWING', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'HIRED', 'REJECTED'];

export function EmployerApplicationsPanel({
  en, locale, employmentJobs, activeJobId, applications, applicationsForJob,
  filteredApplications, applicationsLoading, selectedJob, applicationStatusFilter,
  setApplicationStatusFilter, busyId, onNavigate, selectJob, onUpdateApplication,
  onScheduleInterview, statusLabel, statusVariant, dateLabel,
}: Props) {
  return (<div className="grid items-start gap-4 xl:grid-cols-[16rem_minmax(0,1fr)]">
          <Card className="rounded-lg shadow-none xl:sticky xl:top-4">
            <CardHeader>
              <CardTitle className="text-base">
                {en ? 'Select a role' : 'Chọn vị trí'}
              </CardTitle>
              <CardDescription>
                {en
                  ? 'Applications are grouped by job.'
                  : 'Hồ sơ được nhóm theo từng tin.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {employmentJobs.map((job) => {
                const count =
                  job.id === activeJobId ? applications.length : undefined;
                return (
                  <button
                    key={job.id}
                    className={`w-full rounded-md border px-3 py-3 text-left transition-colors ${activeJobId === job.id ? 'border-primary bg-accent text-accent-foreground' : 'bg-card hover:bg-muted/50'}`}
                    onClick={() => selectJob(job.id)}
                  >
                    <span className="block truncate text-sm font-medium">
                      {job.title}
                    </span>
                    <span className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>{statusLabel(job.status, en)}</span>
                      {count !== undefined && (
                        <Badge variant="secondary">{count}</Badge>
                      )}
                    </span>
                  </button>
                );
              })}
              {!employmentJobs.length && (
                <p className="m-0 text-sm text-muted-foreground">
                  {en
                    ? 'Create a job to start receiving applications.'
                    : 'Tạo tin tuyển dụng để nhận hồ sơ.'}
                </p>
              )}
              <Button
                className="w-full"
                variant="outline"
                onClick={() => onNavigate('jobs')}
              >
                <Plus aria-hidden="true" data-icon="inline-start" />
                {en ? 'Manage jobs' : 'Quản lý tin'}
              </Button>
            </CardContent>
          </Card>
          <Card className="rounded-lg shadow-none">
            <CardHeader className="gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-base">
                    {selectedJob?.title ??
                      (en ? 'Candidate applications' : 'Hồ sơ ứng tuyển')}
                  </CardTitle>
                  <CardDescription>
                    {selectedJob
                      ? `${applicationsForJob.length} ${en ? 'applications' : 'hồ sơ'} · ${selectedJob.location ?? (en ? 'Location not specified' : 'Chưa nêu địa điểm')}`
                      : en
                        ? 'Choose a job to review its candidates.'
                        : 'Chọn tin để xem danh sách ứng viên.'}
                  </CardDescription>
                </div>
                {selectedJob && (
                  <Badge variant={statusVariant(selectedJob.status)}>
                    {statusLabel(selectedJob.status, en)}
                  </Badge>
                )}
              </div>
              <Select
                value={applicationStatusFilter}
                onValueChange={(value) =>
                  setApplicationStatusFilter(value ?? 'ALL')
                }
              >
                <SelectTrigger
                  aria-label={`${applicationStatusFilter === 'ALL' ? (en ? 'All application statuses' : 'Mọi trạng thái hồ sơ') : statusLabel(applicationStatusFilter, en)} — ${en ? 'filter applications by status' : 'lọc hồ sơ theo trạng thái'}`}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">
                    {en ? 'All application statuses' : 'Mọi trạng thái hồ sơ'}
                  </SelectItem>
                  {['SUBMITTED', ...employerStatuses, 'WITHDRAWN'].map(
                    (status) => (
                      <SelectItem key={status} value={status}>
                        {statusLabel(status, en)}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent className="space-y-3">
              {applicationsLoading && (
                <p className="m-0 py-8 text-center text-sm text-muted-foreground">
                  {en ? 'Loading applications…' : 'Đang tải hồ sơ…'}
                </p>
              )}
              {!applicationsLoading &&
                filteredApplications.map((application) => {
                  const isTerminal = [
                    'HIRED',
                    'REJECTED',
                    'WITHDRAWN',
                  ].includes(application.status);
                  return (
                    <article
                      key={application.id}
                      className="space-y-4 rounded-lg border p-4 sm:p-5"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 font-semibold text-primary">
                            {application.applicant.displayName
                              .split(/\s+/)
                              .at(-1)
                              ?.slice(0, 1) ?? 'K'}
                          </span>
                          <div className="min-w-0">
                            <h3 className="m-0 truncate text-base font-semibold">
                              {application.applicant.freelancer?.id ? (
                                <Link
                                  href={`${locale === 'vi' ? '' : `/${locale}`}/candidates/${application.applicant.freelancer.id}`}
                                  className="inline-flex items-center gap-1.5 hover:text-primary hover:underline"
                                >
                                  {application.applicant.displayName}
                                  <ArrowUpRight aria-hidden="true" className="size-3.5" />
                                </Link>
                              ) : application.applicant.displayName}
                            </h3>
                            <p className="mb-0 mt-1 text-sm text-muted-foreground">
                              {application.applicantHeadline ||
                                (en ? 'Candidate' : 'Ứng viên')}
                              {application.applicantLocation
                                ? ` · ${application.applicantLocation}`
                                : ''}
                            </p>
                            <p className="mb-0 mt-1 text-xs text-muted-foreground">
                              {en ? 'Applied' : 'Ứng tuyển'}{' '}
                              {dateLabel(application.createdAt, locale)}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={statusVariant(application.status)}>
                            {statusLabel(application.status, en)}
                          </Badge>
                          <Select
                            disabled={isTerminal || busyId === application.id}
                            value={application.status}
                            onValueChange={(value) =>
                              value &&
                              void onUpdateApplication(application, value)
                            }
                          >
                            <SelectTrigger
                              className="w-44"
                              aria-label={
                                en
                                  ? `Change status for ${application.applicant.displayName}`
                                  : `Đổi trạng thái ${application.applicant.displayName}`
                              }
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {!employerStatuses.includes(
                                application.status,
                              ) && (
                                <SelectItem value={application.status} disabled>
                                  {statusLabel(application.status, en)}
                                </SelectItem>
                              )}
                              {employerStatuses.map((status) => (
                                <SelectItem key={status} value={status}>
                                  {statusLabel(status, en)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isTerminal}
                            onClick={() => {
                              onScheduleInterview(application);
                            }}
                          >
                            <CalendarClock
                              aria-hidden="true"
                              data-icon="inline-start"
                            />
                            {en ? 'Schedule' : 'Lên lịch'}
                          </Button>
                        </div>
                      </div>
                      {application.coverLetter && (
                        <div className="rounded-md bg-muted/50 p-3">
                          <p className="mb-1 mt-0 text-xs font-medium text-muted-foreground">
                            {en ? 'Cover letter' : 'Thư ứng tuyển'}
                          </p>
                          <p className="m-0 whitespace-pre-wrap text-sm leading-6">
                            {application.coverLetter}
                          </p>
                        </div>
                      )}
                      {application.desiredLocation && (
                        <p className="m-0 text-xs text-muted-foreground">
                          {en ? 'Preferred work location' : 'Địa điểm mong muốn'}: {application.desiredLocation}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        {application.resume && (
                          <Badge variant="outline">
                            <FileText aria-hidden="true" />
                            {application.resume.fileName}
                          </Badge>
                        )}
                        {(application.applicantSkills ?? []).map((skill) => (
                          <Badge key={skill} variant="secondary">
                            {skill}
                          </Badge>
                        ))}
                        {!application.resume &&
                          !application.applicantSkills?.length && (
                            <span className="text-xs text-muted-foreground">
                              {en
                                ? 'No résumé or skill details were provided.'
                                : 'Ứng viên chưa đính kèm CV hoặc kỹ năng.'}
                            </span>
                          )}
                      </div>
                      {application.interviews.length > 0 && (
                        <div className="space-y-2 border-t pt-3">
                          {application.interviews.map((interview) => (
                            <div
                              key={interview.id}
                              className="flex flex-wrap items-center justify-between gap-2 text-sm"
                            >
                              <span className="inline-flex items-center gap-2 text-foreground">
                                <Clock3
                                  aria-hidden="true"
                                  className="size-4 text-primary"
                                />
                                {dateLabel(interview.startsAt, locale)} ·{' '}
                                {new Intl.DateTimeFormat(
                                  locale === 'en' ? 'en-US' : 'vi-VN',
                                  { hour: '2-digit', minute: '2-digit' },
                                ).format(new Date(interview.startsAt))}{' '}
                                · {interview.durationMinutes}{' '}
                                {en ? 'min' : 'phút'}
                              </span>
                              {interview.meetingUrl && (
                                <a
                                  className="text-primary underline-offset-4 hover:underline"
                                  href={interview.meetingUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {en
                                    ? 'Open meeting link'
                                    : 'Mở liên kết phỏng vấn'}
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              {!applicationsLoading && !filteredApplications.length && (
                <div className="rounded-md border border-dashed px-4 py-10 text-center">
                  <UsersRound
                    aria-hidden="true"
                    className="mx-auto size-6 text-muted-foreground"
                  />
                  <p className="mb-0 mt-3 font-medium">
                    {applicationsForJob.length
                      ? en
                        ? 'No applications match this status.'
                        : 'Không có hồ sơ khớp trạng thái này.'
                      : en
                        ? 'No applications for this job yet.'
                        : 'Tin này chưa có hồ sơ ứng tuyển.'}
                  </p>
                  <p className="mb-0 mt-1 text-sm text-muted-foreground">
                    {en
                      ? 'New candidates will appear here.'
                      : 'Hồ sơ mới sẽ xuất hiện tại đây.'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>  );
}
