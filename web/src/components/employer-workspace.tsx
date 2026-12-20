'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale } from 'next-intl';
import { ToastFeedback } from '@/components/toast-provider';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmployerOverviewPanel } from '@/components/employer-overview-panel';
import { EmployerJobsPanel } from '@/components/employer-jobs-panel';
import { EmployerApplicationsPanel } from '@/components/employer-applications-panel';
import { EmployerJobEditorDialog } from '@/components/employer-job-editor-dialog';
import { EmployerInterviewDialog } from '@/components/employer-interview-dialog';
import { ConfirmActionDialog } from '@/components/confirm-action-dialog';
import type { ApiPage } from '@/lib/client-api';
import { statusLabel as formatStatusLabel } from '@/lib/status-labels';
import type { Job } from '@/features/jobs/types/job';
import {
  AI_JOB_DRAFT_HANDOFF_KEY,
  parseAiJobDraftHandoff,
} from '@/lib/ai-job-draft-handoff';

export type EmployerInterview = {
  id: string;
  startsAt: string;
  durationMinutes: number;
  meetingUrl?: string | null;
  notes?: string | null;
  status: string;
};

export type EmployerApplication = {
  id: string;
  status: string;
  coverLetter: string;
  desiredLocation?: string | null;
  createdAt: string;
  applicant: {
    id: string;
    displayName: string;
    freelancer?: {
      id: string;
      headline: string;
      location?: string | null;
      avatarUrl?: string | null;
      skills: Array<{ skill: { name: string } }>;
    } | null;
  };
  resume?: { id: string; fileName: string } | null;
  job: { id: string; title: string; category?: string };
  interviews: EmployerInterview[];
  applicantHeadline?: string;
  applicantLocation?: string;
  applicantSkills?: string[];
};

export type EmployerTab = 'overview' | 'jobs' | 'applications';
type Request = <T>(path: string, init?: RequestInit) => Promise<T>;
export type JobForm = {
  category: 'EMPLOYMENT' | 'FREELANCE';
  title: string;
  description: string;
  employmentType: string;
  minExperienceMonths: string;
  contractType: 'FIXED' | 'HOURLY';
  currency: 'VND' | 'USD';
  location: string;
  remote: boolean;
  amountMin: string;
  amountMax: string;
  skills: string;
};
type JobPayload = {
  title: string;
  description: string;
  category: 'EMPLOYMENT' | 'FREELANCE';
  employmentType?: string;
  minExperienceMonths?: number;
  type: 'FIXED' | 'HOURLY';
  currency: 'VND' | 'USD';
  budgetMin?: number;
  budgetMax?: number;
  salaryMin?: number;
  salaryMax?: number;
  location: string;
  isRemote: boolean;
  skills: string[];
};
export type InterviewForm = {
  startsAt: string;
  durationMinutes: string;
  meetingUrl: string;
  notes: string;
};

const emptyJobForm: JobForm = {
  category: 'EMPLOYMENT',
  title: '',
  description: '',
  employmentType: 'FULL_TIME',
  minExperienceMonths: '0',
  contractType: 'FIXED',
  currency: 'VND',
  location: '',
  remote: false,
  amountMin: '',
  amountMax: '',
  skills: '',
};
const emptyInterviewForm: InterviewForm = {
  startsAt: '',
  durationMinutes: '30',
  meetingUrl: '',
  notes: '',
};
function categoryLabel(category: Job['category'], en: boolean) {
  return category === 'FREELANCE'
    ? en
      ? 'Freelance project'
      : 'Dự án freelance'
    : en
      ? 'Employment'
      : 'Việc làm';
}

function responseItems<T>(response: ApiPage<T> | T[] | { items?: T[] }): T[] {
  if (Array.isArray(response)) return response;
  return response.items ?? [];
}

function copyJob(job: Job): Job {
  return {
    ...job,
    organization: job.organization ? { ...job.organization } : job.organization,
    skills: job.skills?.map((item) => ({
      ...item,
      skill: item.skill ? { ...item.skill } : undefined,
    })),
  };
}

function attachApplicationJob(
  application: EmployerApplication,
  job: Job,
): EmployerApplication {
  return {
    ...application,
    job: application.job?.title
      ? application.job
      : { id: job.id, title: job.title, category: job.category },
    interviews: application.interviews ?? [],
    applicantHeadline:
      application.applicantHeadline ?? application.applicant.freelancer?.headline,
    applicantLocation:
      application.applicantLocation ?? application.applicant.freelancer?.location ?? undefined,
    applicantSkills:
      application.applicantSkills ??
      application.applicant.freelancer?.skills.map(({ skill }) => skill.name),
  };
}

function statusLabel(status: string, en: boolean) {
  return formatStatusLabel(status, en);
}

function statusVariant(
  status: string,
): 'default' | 'secondary' | 'outline' | 'destructive' {
  if (status === 'OPEN' || status === 'HIRED') return 'default';
  if (status === 'REJECTED' || status === 'CANCELLED' || status === 'CLOSED')
    return 'destructive';
  if (status === 'DRAFT' || status === 'SUBMITTED' || status === 'REVIEWING')
    return 'secondary';
  return 'outline';
}

function dateLabel(value: string | undefined, locale: string) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return '—';
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'vi-VN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function salaryLabel(job: Job, en: boolean) {
  const employment = job.category !== 'FREELANCE';
  const minimumValue = employment ? job.salaryMin : job.budgetMin;
  const maximumValue = employment ? job.salaryMax : job.budgetMax;
  const minimum =
    minimumValue === null || minimumValue === undefined || minimumValue === ''
      ? undefined
      : Number(minimumValue);
  const maximum =
    maximumValue === null || maximumValue === undefined || maximumValue === ''
      ? undefined
      : Number(maximumValue);
  if (minimum === undefined && maximum === undefined) {
    if (employment) return en ? 'Salary not specified' : 'Chưa nêu mức lương';
    return en ? 'Budget not specified' : 'Chưa nêu ngân sách';
  }
  const format = (amount: number) =>
    new Intl.NumberFormat(en ? 'en-US' : 'vi-VN', {
      maximumFractionDigits: 0,
    }).format(amount);
  const range =
    minimum !== undefined && maximum !== undefined
      ? `${format(minimum)} – ${format(maximum)}`
      : format(minimum ?? maximum ?? 0);
  const unit =
    !employment && job.type === 'HOURLY' ? (en ? ' / hour' : ' / giờ') : '';
  return `${range} ${job.currency ?? (employment ? 'VND' : 'USD')}${unit}`;
}

function jobFormFrom(job?: Job): JobForm {
  if (!job) return { ...emptyJobForm };
  const category = job.category === 'FREELANCE' ? 'FREELANCE' : 'EMPLOYMENT';
  return {
    category,
    title: job.title,
    description: job.description,
    employmentType: job.employmentType ?? 'FULL_TIME',
    minExperienceMonths: String(job.minExperienceMonths ?? 'UNKNOWN'),
    contractType: job.type,
    currency: job.currency === 'USD' ? 'USD' : 'VND',
    location: job.location ?? '',
    remote: job.isRemote,
    amountMin: String(
      category === 'EMPLOYMENT' ? (job.salaryMin ?? '') : (job.budgetMin ?? ''),
    ),
    amountMax: String(
      category === 'EMPLOYMENT' ? (job.salaryMax ?? '') : (job.budgetMax ?? ''),
    ),
    skills:
      job.skills
        ?.map((skill) => skill.skill?.name)
        .filter(Boolean)
        .join(', ') ?? '',
  };
}

function jobPayload(form: JobForm): JobPayload {
  const amountMin = form.amountMin ? Number(form.amountMin) : undefined;
  const amountMax = form.amountMax ? Number(form.amountMax) : undefined;
  const employment = form.category === 'EMPLOYMENT';
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    category: form.category,
    ...(employment
      ? {
          employmentType: form.employmentType,
          ...(form.minExperienceMonths === 'UNKNOWN'
            ? {}
            : { minExperienceMonths: Number(form.minExperienceMonths) }),
        }
      : {}),
    type: employment ? 'FIXED' : form.contractType,
    currency: employment ? 'VND' : 'USD',
    ...(employment
      ? { salaryMin: amountMin, salaryMax: amountMax }
      : { budgetMin: amountMin, budgetMax: amountMax }),
    location: form.location.trim(),
    isRemote: form.remote,
    skills: form.skills
      .split(',')
      .map((skill) => skill.trim())
      .filter(Boolean),
  };
}

export function EmployerWorkspace({
  tab,
  preferredJobId,
  openCreateJobOnMount = false,
  onSelectJob,
  request,
  onNavigate,
}: {
  tab: EmployerTab;
  preferredJobId?: string;
  openCreateJobOnMount?: boolean;
  onSelectJob: (jobId: string) => void;
  request: Request;
  onNavigate: (tab: string) => void;
}) {
  const locale = useLocale();
  const en = locale === 'en';
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<EmployerApplication[]>([]);
  const [overviewApplications, setOverviewApplications] = useState<EmployerApplication[]>([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [search, setSearch] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState('ALL');
  const [applicationStatusFilter, setApplicationStatusFilter] = useState('ALL');
  const [jobsLoading, setJobsLoading] = useState(true);
  const [applicationsLoading, setApplicationsLoading] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingCancelJob, setPendingCancelJob] = useState<Job | null>(null);
  const [jobDialogOpen, setJobDialogOpen] = useState(openCreateJobOnMount);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [jobForm, setJobForm] = useState<JobForm>(emptyJobForm);
  const [jobPublishNow, setJobPublishNow] = useState(false);
  const [applicationDialog, setApplicationDialog] =
    useState<EmployerApplication | null>(null);
  const [interviewForm, setInterviewForm] =
    useState<InterviewForm>(emptyInterviewForm);

  useEffect(() => {
    if (!openCreateJobOnMount) return;
    try {
      const rawDraft = window.sessionStorage.getItem(AI_JOB_DRAFT_HANDOFF_KEY);
      if (!rawDraft) return;
      window.sessionStorage.removeItem(AI_JOB_DRAFT_HANDOFF_KEY);
      const draft = parseAiJobDraftHandoff(rawDraft);
      if (!draft) return;
      setEditingJob(null);
      setJobForm((current) => ({
        ...current,
        title: draft.title,
        description: draft.description,
        skills: draft.skills.join(', '),
      }));
      setJobPublishNow(false);
    } catch {
      // The create form remains usable if browser storage is unavailable.
    }
  }, [openCreateJobOnMount]);

  const employmentJobs = useMemo(
    () => jobs.filter((job) => !job.category || job.category === 'EMPLOYMENT'),
    [jobs],
  );
  const freelanceJobs = useMemo(
    () => jobs.filter((job) => job.category === 'FREELANCE'),
    [jobs],
  );
  const openJobs = jobs.filter((job) => job.status === 'OPEN');
  const openEmploymentJobs = employmentJobs.filter(
    (job) => job.status === 'OPEN',
  );
  const draftJobs = jobs.filter((job) => job.status === 'DRAFT');
  const latestApplications = useMemo(
    () =>
      [...overviewApplications].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      ),
    [overviewApplications],
  );
  const upcomingInterviews = useMemo(
    () =>
      overviewApplications
        .flatMap((application) =>
          application.interviews
            .filter(
              (interview) =>
                new Date(interview.startsAt).getTime() >= Date.now(),
            )
            .map((interview) => ({ application, interview })),
        )
        .sort((a, b) =>
          a.interview.startsAt.localeCompare(b.interview.startsAt),
        ),
    [overviewApplications],
  );
  const reviewCount = overviewApplications.filter((application) =>
    ['SUBMITTED', 'REVIEWING'].includes(application.status),
  ).length;
  const pipeline = [
    { status: 'SUBMITTED', label: en ? 'New' : 'Mới nhận' },
    { status: 'REVIEWING', label: en ? 'In review' : 'Đang xem' },
    { status: 'SHORTLISTED', label: en ? 'Shortlisted' : 'Danh sách ngắn' },
    { status: 'INTERVIEW', label: en ? 'Interview' : 'Phỏng vấn' },
    { status: 'OFFERED', label: en ? 'Offer' : 'Đề nghị' },
  ];
  const activeJobId =
    selectedJobId ||
    preferredJobId ||
    openEmploymentJobs[0]?.id ||
    employmentJobs[0]?.id ||
    '';
  const filteredJobs = jobs.filter((job) => {
    const matchesSearch =
      `${job.title} ${job.location ?? ''} ${job.skills?.map((skill) => skill.skill?.name).join(' ') ?? ''}`
        .toLocaleLowerCase(en ? 'en' : 'vi')
        .includes(search.toLocaleLowerCase(en ? 'en' : 'vi'));
    return (
      matchesSearch &&
      (jobStatusFilter === 'ALL' || job.status === jobStatusFilter)
    );
  });
  const selectedJob = employmentJobs.find((job) => job.id === activeJobId);
  const applicationsForJob = activeJobId ? applications : [];
  const filteredApplications = applicationsForJob.filter(
    (application) =>
      applicationStatusFilter === 'ALL' ||
      application.status === applicationStatusFilter,
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setJobsLoading(true);
      setError('');
      try {
        const response = await request<ApiPage<Job> | Job[]>(
          '/jobs/mine?limit=100',
        );
        if (!cancelled) setJobs(responseItems(response).map(copyJob));
      } catch (cause) {
        if (!cancelled)
          setError(
            cause instanceof Error
              ? cause.message
              : en
                ? 'Could not load jobs.'
                : 'Không tải được tin tuyển dụng.',
          );
      } finally {
        if (!cancelled) setJobsLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [request, en]);

  useEffect(() => {
    if (!employmentJobs.length) return;
    let cancelled = false;
    async function loadOverview() {
      const recentJobs = employmentJobs.slice(0, 4);
      const batches = await Promise.allSettled(
        recentJobs.map((job) =>
          request<ApiPage<EmployerApplication> | EmployerApplication[]>(
            `/jobs/${job.id}/applications?limit=100`,
          ),
        ),
      );
      if (cancelled) return;
      const next = batches.flatMap((result, index) =>
        result.status === 'fulfilled'
          ? responseItems(result.value).map((application) =>
              attachApplicationJob(application, recentJobs[index]),
            )
          : [],
      );
      setOverviewApplications(next);
    }
    void loadOverview();
    return () => {
      cancelled = true;
    };
  }, [employmentJobs, request]);

  useEffect(() => {
    if (!activeJobId) return;
    let cancelled = false;
    async function loadApplications() {
      setApplicationsLoading(true);
      setError('');
      try {
        const response = await request<
          ApiPage<EmployerApplication> | EmployerApplication[]
        >(`/jobs/${activeJobId}/applications?limit=100`);
        const job = employmentJobs.find((item) => item.id === activeJobId);
        if (!cancelled)
          setApplications(
            responseItems(response).map((application) =>
              job ? attachApplicationJob(application, job) : application,
            ),
          );
      } catch (cause) {
        if (!cancelled)
          setError(
            cause instanceof Error
              ? cause.message
              : en
                ? 'Could not load applications.'
                : 'Không tải được hồ sơ ứng tuyển.',
          );
      } finally {
        if (!cancelled) setApplicationsLoading(false);
      }
    }
    void loadApplications();
    return () => {
      cancelled = true;
    };
  }, [activeJobId, employmentJobs, request, en]);

  function updateJob(next: Job) {
    setJobs((current) => {
      const updated = current.some((job) => job.id === next.id)
        ? current.map((job) => (job.id === next.id ? next : job))
        : [next, ...current];
      return updated;
    });
  }

  function openCreateJob() {
    setEditingJob(null);
    setJobForm({ ...emptyJobForm });
    setJobPublishNow(false);
    setJobDialogOpen(true);
  }

  function selectJob(jobId: string) {
    setSelectedJobId(jobId);
    onSelectJob(jobId);
  }

  function openEditJob(job: Job) {
    setEditingJob(job);
    setJobForm(jobFormFrom(job));
    setJobPublishNow(false);
    setJobDialogOpen(true);
  }

  async function submitJob(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (
      jobForm.title.trim().length < 5 ||
      jobForm.description.trim().length < 30
    ) {
      setError(
        en
          ? 'Add a title of at least 5 characters and a description of at least 30 characters.'
          : 'Tiêu đề cần ít nhất 5 ký tự và mô tả cần ít nhất 30 ký tự.',
      );
      return;
    }
    const normalizedSkills = jobForm.skills
      .split(',')
      .map((skill) => skill.trim())
      .filter(Boolean);
    if (
      normalizedSkills.length > 20 ||
      normalizedSkills.some((skill) => skill.length > 80)
    ) {
      setError(
        en
          ? 'Add no more than 20 skills, each up to 80 characters.'
          : 'Nhập tối đa 20 kỹ năng, mỗi kỹ năng không quá 80 ký tự.',
      );
      return;
    }
    const min = jobForm.amountMin ? Number(jobForm.amountMin) : undefined;
    const max = jobForm.amountMax ? Number(jobForm.amountMax) : undefined;
    const amountLimit =
      jobForm.category === 'EMPLOYMENT' ? 100_000_000_000 : 1_000_000;
    if (
      (min !== undefined &&
        (!Number.isFinite(min) || min < 0 || min > amountLimit)) ||
      (max !== undefined &&
        (!Number.isFinite(max) || max < 0 || max > amountLimit)) ||
      (min !== undefined && max !== undefined && min > max)
    ) {
      setError(
        en
          ? 'Check the compensation range.'
          : 'Kiểm tra lại khoảng lương hoặc ngân sách.',
      );
      return;
    }
    setBusyId(editingJob?.id ?? 'new-job');
    try {
      let saved: Job;
      if (editingJob) {
        saved = await request<Job>(`/jobs/${editingJob.id}`, {
          method: 'PATCH',
          body: JSON.stringify(jobPayload(jobForm)),
        });
        if (saved.status !== editingJob.status)
          saved.status = editingJob.status;
        updateJob(saved);
      } else {
        saved = await request<Job>('/jobs', {
          method: 'POST',
          body: JSON.stringify(jobPayload(jobForm)),
        });
        if (jobPublishNow) {
          try {
            await request(`/jobs/${saved.id}/publish`, { method: 'POST' });
            saved = {
              ...saved,
              status: 'OPEN',
              publishedAt: new Date().toISOString(),
            };
          } catch (publishCause) {
            updateJob(saved);
            setJobDialogOpen(false);
            setError(
              publishCause instanceof Error
                ? `${en ? 'Draft saved, but publishing failed:' : 'Đã lưu bản nháp nhưng đăng tin thất bại:'} ${publishCause.message}`
                : en
                  ? 'Draft saved, but publishing failed. Publish it from your job list.'
                  : 'Đã lưu bản nháp nhưng chưa đăng được. Bạn có thể đăng từ danh sách tin.',
            );
            return;
          }
        }
        updateJob(saved);
      }
      setJobDialogOpen(false);
      setNotice(
        editingJob
          ? en
            ? 'Opportunity details saved.'
            : 'Đã lưu nội dung cơ hội.'
          : jobPublishNow
            ? en
              ? 'Opportunity published.'
              : 'Đã đăng cơ hội.'
            : en
              ? 'Draft saved.'
              : 'Đã lưu bản nháp.',
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not save this job.'
            : 'Không lưu được tin tuyển dụng.',
      );
    } finally {
      setBusyId('');
    }
  }

  async function publishJob(job: Job) {
    setError('');
    setNotice('');
    setBusyId(job.id);
    try {
      await request(`/jobs/${job.id}/publish`, { method: 'POST' });
      updateJob({
        ...job,
        status: 'OPEN',
        publishedAt: new Date().toISOString(),
      });
      setNotice(
        en
          ? 'Job is now open to applicants.'
          : 'Tin đã được đăng và có thể nhận hồ sơ.',
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not publish this job.'
            : 'Không đăng được tin.',
      );
    } finally {
      setBusyId('');
    }
  }

  function cancelJob(job: Job) {
    setPendingCancelJob(job);
  }

  async function confirmCancelJob(job: Job) {
    const isEmployment = job.category !== 'FREELANCE';
    setError('');
    setNotice('');
    setBusyId(job.id);
    try {
      await request(`/jobs/${job.id}/cancel`, { method: 'POST' });
      updateJob({ ...job, status: 'CANCELLED' });
      setNotice(en ? 'Opportunity closed.' : 'Đã đóng cơ hội.');
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not cancel this job.'
            : 'Không hủy được tin.',
      );
    } finally {
      setBusyId('');
      setPendingCancelJob(null);
    }
  }

  async function changeAvailability(job: Job, action: 'pause' | 'resume') {
    setError('');
    setNotice('');
    setBusyId(job.id);
    const nextStatus = action === 'pause' ? 'PAUSED' : 'OPEN';
    try {
      await request(`/jobs/${job.id}/${action}`, { method: 'POST' });
      updateJob({ ...job, status: nextStatus });
      setNotice(
        action === 'pause'
          ? en
            ? 'Opportunity paused.'
            : 'Đã tạm dừng cơ hội.'
          : en
            ? 'Opportunity is open again.'
            : 'Đã mở lại cơ hội.',
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not update the opportunity.'
            : 'Không thể cập nhật cơ hội.',
      );
    } finally {
      setBusyId('');
    }
  }

  async function updateApplication(
    application: EmployerApplication,
    status: string,
  ) {
    setError('');
    setNotice('');
    setBusyId(application.id);
    try {
      await request(`/applications/${application.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const update = (items: EmployerApplication[]) =>
        items.map((item) =>
          item.id === application.id ? { ...item, status } : item,
        );
      setApplications(update);
      setOverviewApplications(update);
      setNotice(
        en
          ? `Application moved to ${statusLabel(status, true)}.`
          : `Đã cập nhật hồ sơ: ${statusLabel(status, false)}.`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not update application.'
            : 'Không cập nhật được hồ sơ.',
      );
    } finally {
      setBusyId('');
    }
  }

  function openInterview(application: EmployerApplication) {
    setApplicationDialog(application);
    setInterviewForm(emptyInterviewForm);
  }

  async function scheduleInterview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!applicationDialog || !interviewForm.startsAt) return;
    const startsAt = new Date(interviewForm.startsAt);
    const durationMinutes = Number(interviewForm.durationMinutes);
    if (
      startsAt.getTime() <= Date.now() ||
      durationMinutes < 15 ||
      durationMinutes > 180
    ) {
      setError(
        en
          ? 'Choose a future date and a duration from 15 to 180 minutes.'
          : 'Chọn thời gian trong tương lai và thời lượng từ 15 đến 180 phút.',
      );
      return;
    }
    setError('');
    setBusyId(applicationDialog.id);
    try {
      const interview = await request<EmployerInterview>(
        `/applications/${applicationDialog.id}/interviews`,
        {
          method: 'POST',
          body: JSON.stringify({
            startsAt: startsAt.toISOString(),
            durationMinutes,
            meetingUrl: interviewForm.meetingUrl || undefined,
            notes: interviewForm.notes || undefined,
          }),
        },
      );
      const update = (items: EmployerApplication[]) =>
        items.map((item) =>
          item.id === applicationDialog.id
            ? {
                ...item,
                status: 'INTERVIEW',
                interviews: [...item.interviews, interview],
              }
            : item,
        );
      setApplications(update);
      setOverviewApplications(update);
      setApplicationDialog(null);
      setInterviewForm(emptyInterviewForm);
      setNotice(en ? 'Interview scheduled.' : 'Đã lên lịch phỏng vấn.');
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not schedule the interview.'
            : 'Không thể lên lịch phỏng vấn.',
      );
    } finally {
      setBusyId('');
    }
  }

  return (
    <section className="space-y-5">
      {notice && <ToastFeedback message={notice} type="success" />}
      {error && <ToastFeedback message={error} type="error" />}
      {tab === 'overview' && (
        <>
          <div className="flex justify-end">
            <Button onClick={openCreateJob}>
              <Plus aria-hidden="true" data-icon="inline-start" />
              {en ? 'Create a job' : 'Tạo tin tuyển dụng'}
            </Button>
          </div>
          <EmployerOverviewPanel
            en={en}
            locale={locale}
            jobs={jobs}
            openJobs={openJobs}
            draftJobs={draftJobs}
            reviewCount={reviewCount}
            upcomingInterviews={upcomingInterviews}
            overviewApplications={overviewApplications}
            latestApplications={latestApplications}
            pipeline={pipeline}
            onNavigate={onNavigate}
            selectJob={selectJob}
            openEditJob={openEditJob}
            categoryLabel={categoryLabel}
            salaryLabel={salaryLabel}
            statusLabel={statusLabel}
            statusVariant={statusVariant}
            dateLabel={dateLabel}
          />
        </>
      )}
      {tab === 'jobs' && <EmployerJobsPanel en={en} locale={locale} jobs={jobs} employmentJobs={employmentJobs} freelanceJobs={freelanceJobs} filteredJobs={filteredJobs} jobsLoading={jobsLoading} search={search} setSearch={setSearch} jobStatusFilter={jobStatusFilter} setJobStatusFilter={setJobStatusFilter} busyId={busyId} openCreateJob={openCreateJob} onNavigate={onNavigate} selectJob={selectJob} openEditJob={openEditJob} publishJob={publishJob} changeAvailability={changeAvailability} cancelJob={cancelJob} categoryLabel={categoryLabel} salaryLabel={salaryLabel} statusLabel={statusLabel} statusVariant={statusVariant} dateLabel={dateLabel} />}
      {tab === 'applications' && <EmployerApplicationsPanel en={en} locale={locale} employmentJobs={employmentJobs} activeJobId={activeJobId} applications={applications} applicationsForJob={applicationsForJob} filteredApplications={filteredApplications} applicationsLoading={applicationsLoading} selectedJob={selectedJob} applicationStatusFilter={applicationStatusFilter} setApplicationStatusFilter={setApplicationStatusFilter} busyId={busyId} onNavigate={onNavigate} selectJob={selectJob} onUpdateApplication={updateApplication} onScheduleInterview={openInterview} statusLabel={statusLabel} statusVariant={statusVariant} dateLabel={dateLabel} />}
      <EmployerJobEditorDialog jobDialogOpen={jobDialogOpen} setJobDialogOpen={setJobDialogOpen} editingJob={editingJob} en={en} locale={locale} jobForm={jobForm} setJobForm={setJobForm} jobPublishNow={jobPublishNow} setJobPublishNow={setJobPublishNow} busyId={busyId} submitJob={submitJob} categoryLabel={categoryLabel} />
      <EmployerInterviewDialog applicationDialog={applicationDialog} interviewForm={interviewForm} setInterviewForm={setInterviewForm} busyId={busyId} en={en} onSubmit={scheduleInterview} onClose={() => setApplicationDialog(null)} />
      <ConfirmActionDialog
        open={pendingCancelJob !== null}
        onOpenChange={(open) => {
          if (!open) setPendingCancelJob(null);
        }}
        title={en ? 'Close this opportunity?' : 'Đóng cơ hội này?'}
        description={pendingCancelJob
          ? en
            ? pendingCancelJob.category !== 'FREELANCE'
              ? `Close “${pendingCancelJob.title}”? Candidates will no longer be able to submit new applications.`
              : `Close “${pendingCancelJob.title}”? Pending proposals for this opportunity will be declined.`
            : pendingCancelJob.category !== 'FREELANCE'
              ? `Đóng “${pendingCancelJob.title}”? Ứng viên sẽ không thể nộp hồ sơ mới.`
              : `Đóng “${pendingCancelJob.title}”? Các đề xuất đang chờ cho cơ hội này sẽ bị từ chối.`
          : ''}
        confirmLabel={en ? 'Close opportunity' : 'Đóng cơ hội'}
        cancelLabel={en ? 'Keep open' : 'Giữ lại'}
        destructive
        busy={busyId !== ''}
        onConfirm={() => {
          if (pendingCancelJob) void confirmCancelJob(pendingCancelJob);
        }}
      />
    </section>
  );
}
