'use client';

import { dashboardClasses } from '@/lib/dashboard-classes';
import { ToastFeedback } from '@/components/toast-provider';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { formatMoney } from '@/lib/api';
import { statusLabel } from '@/lib/status-labels';
import { clientApi } from '@/lib/client-api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle, Bell, Check, CircleCheck, Clock3, Inbox, RefreshCw } from 'lucide-react';

type Page<T> = { items: T[]; total?: number };
type JobSummary = {
  id: string;
  title: string;
  category?: string;
  status: string;
  currency: string;
  budgetMin?: number | string | null;
  budgetMax?: number | string | null;
  salaryMin?: number | string | null;
  salaryMax?: number | string | null;
  client?: { companyName?: string };
};
type Offer = {
  id: string;
  version: number;
  senderUserId: string;
  amount: number | string;
  currency: string;
  message: string;
  createdAt: string;
};
type Proposal = {
  id: string;
  status: string;
  bidAmount: number | string;
  currency: string;
  coverLetter: string;
  offerVersion: number;
  freelancer?: { userId: string; headline?: string };
  job: JobSummary;
  offers: Offer[];
};
type SavedJob = { job: JobSummary; createdAt: string };
type Notification = {
  id: string;
  type: string;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
};

function notificationBody(type: string, body: string, en: boolean) {
  if (en) return body;
  const translate = (pattern: RegExp, build: (parts: string[]) => string) => {
    const match = body.match(pattern);
    return match ? build(match.slice(1)) : null;
  };
  const templates: Record<string, string | null> = {
    NEW_PROPOSAL: translate(/^(.+) applied to (.+)\.$/, ([person, job]) => `${person} đã gửi đề xuất cho cơ hội “${job}”.`),
    PROPOSAL_COUNTER_OFFER: translate(/^A new (.+) offer was sent for (.+)\.$/, ([amount, job]) => `Bạn nhận được đề nghị mức ${amount} cho cơ hội “${job}”.`),
    PROPOSAL_ACCEPTED: translate(/^Your proposal for (.+) was accepted\.$/, ([job]) => `Đề xuất của bạn cho cơ hội “${job}” đã được chấp nhận.`),
    CONTRACT_CREATED: translate(/^A contract for (.+) is ready\.$/, ([job]) => `Hợp đồng cho cơ hội “${job}” đã sẵn sàng.`),
    CONTRACT_COMPLETED: translate(/^The contract for (.+) is complete\.$/, ([job]) => `Hợp đồng cho cơ hội “${job}” đã hoàn thành.`),
    CONTRACT_CANCELLATION_REQUESTED: translate(/^A cancellation was requested for (.+)\.$/, ([job]) => `Có yêu cầu kết thúc hợp đồng cho cơ hội “${job}”.`),
    CONTRACT_CANCELLED: translate(/^The contract was cancelled\. (.+) in unused escrow was refunded\.$/, ([amount]) => `Hợp đồng đã kết thúc. ${amount} tiền ký quỹ chưa sử dụng đã được hoàn lại.`),
    CONTRACT_CANCELLATION_REJECTED: body === 'The cancellation request was declined.' ? 'Yêu cầu kết thúc hợp đồng đã bị từ chối.' : null,
    MILESTONE_SUBMITTED: translate(/^A milestone was submitted for (.+)\.$/, ([job]) => `Một hạng mục của cơ hội “${job}” đã được gửi để duyệt.`),
    MILESTONE_FUNDED: translate(/^A milestone for (.+) has been funded\.$/, ([job]) => `Hạng mục của cơ hội “${job}” đã được cấp ngân sách.`),
    MILESTONE_REFUNDED: translate(/^Escrow for a milestone on (.+) was returned to the client wallet\.$/, ([job]) => `Khoản ký quỹ cho hạng mục của cơ hội “${job}” đã được hoàn vào ví nhà tuyển dụng.`),
    MILESTONE_RELEASED: translate(/^A milestone payment for (.+) was released\.$/, ([job]) => `Khoản thanh toán hạng mục của cơ hội “${job}” đã được giải ngân.`),
    TIME_ENTRY_SUBMITTED: translate(/^A (\d+)-minute time entry was submitted for (.+)\.$/, ([minutes, job]) => `Bảng chấm công ${minutes} phút cho cơ hội “${job}” đã được gửi.`),
    TIME_ENTRY_PAID: translate(/^Your (\d+)-minute time entry for (.+) was paid\.$/, ([minutes, job]) => `Bảng chấm công ${minutes} phút của bạn cho cơ hội “${job}” đã được thanh toán.`),
    TIME_ENTRY_REJECTED: translate(/^A time entry for (.+) was rejected\.$/, ([job]) => `Bảng chấm công cho cơ hội “${job}” đã bị từ chối.`),
    NEW_REVIEW: body === 'Your contract partner left a review after the contract was completed.' ? 'Đối tác đã để lại đánh giá sau khi hợp đồng hoàn thành.' : null,
  };
  if (type.startsWith('PROPOSAL_') && !templates[type]) {
    return translate(/^The proposal for (.+) was updated\.$/, ([job]) => `Đề xuất cho cơ hội “${job}” đã được cập nhật.`) ?? body;
  }
  return templates[type] ?? body;
}

function proposalStatusLabel(status: string, en: boolean) {
  return statusLabel(status, en);
}

function ErrorNotice({ message }: { message: string }) {
  return <ToastFeedback message={message} type="error" />;
}

export function ProposalWorkspace({
  activeMode,
  userId,
}: {
  activeMode: string;
  userId: string;
}) {
  const isClient = activeMode === 'CLIENT';
  const locale = useLocale();
  const en = locale === 'en';
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [jobId, setJobId] = useState('');
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const proposalRequestSequence = useRef(0);
  const [draft, setDraft] = useState<{
    proposalId: string;
    amount: string;
    message: string;
  } | null>(null);

  async function loadForJob(id: string) {
    const requestId = ++proposalRequestSequence.current;
    if (!id) {
      setProposals([]);
      return;
    }
    try {
      const page = await clientApi<Page<Proposal>>(
        `/jobs/${id}/proposals?limit=100`,
      );
      if (requestId === proposalRequestSequence.current) {
        setProposals(page.items ?? []);
      }
    } catch (cause) {
      if (requestId === proposalRequestSequence.current) {
        setError(
          cause instanceof Error ? cause.message : 'Không thể tải đề xuất.',
        );
      }
    }
  }

  async function reload() {
    const requestId = ++proposalRequestSequence.current;
    setError('');
    try {
      if (isClient) {
        const page = await clientApi<Page<JobSummary>>('/jobs/mine?limit=100');
        if (requestId !== proposalRequestSequence.current) return;
        const freelanceJobs = (page.items ?? []).filter(
          (job) => job.category !== 'EMPLOYMENT',
        );
        setJobs(freelanceJobs);
        const selected = freelanceJobs.some((job) => job.id === jobId)
          ? jobId
          : (freelanceJobs[0]?.id ?? '');
        setJobId(selected);
        await loadForJob(selected);
      } else {
        const page = await clientApi<Page<Proposal>>(
          '/proposals/mine?limit=100',
        );
        if (requestId === proposalRequestSequence.current) {
          setProposals(page.items ?? []);
        }
      }
    } catch (cause) {
      if (requestId === proposalRequestSequence.current) {
        setError(
          cause instanceof Error ? cause.message : 'Không thể tải đề xuất.',
        );
      }
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload(); /* Initial data is loaded once for the selected role. */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isClient]);

  async function mutate(
    proposal: Proposal,
    action: 'accept' | 'shortlist' | 'decline' | 'withdraw',
  ) {
    setBusy(proposal.id);
    setError('');
    setNotice('');
    try {
      if (action === 'accept')
        await clientApi(`/proposals/${proposal.id}/accept`, { method: 'POST' });
      else
        await clientApi(`/proposals/${proposal.id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({
            status: {
              shortlist: 'SHORTLISTED',
              decline: 'DECLINED',
              withdraw: 'WITHDRAWN',
            }[action],
          }),
        });
      setNotice(en ? (
        action === 'accept' ? 'Offer accepted and contract created.' : 'Proposal status updated.'
      ) : (
        action === 'accept'
          ? 'Đã chấp nhận đề xuất và tạo hợp đồng.'
          : 'Đã cập nhật trạng thái đề xuất.'
      ));
      await reload();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Không thể cập nhật đề xuất.',
      );
    } finally {
      setBusy('');
    }
  }

  async function sendCounter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const message = draft.message.trim();
    if (message.length < 10) {
      setError(en ? 'Enter at least 10 non-space characters.' : 'Nhập ít nhất 10 ký tự không phải dấu cách.');
      return;
    }
    setBusy(draft.proposalId);
    setError('');
    setNotice('');
    try {
      await clientApi(`/proposals/${draft.proposalId}/counter-offers`, {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(draft.amount),
          message,
        }),
      });
      setNotice(en ? 'Counter-offer sent.' : 'Đã gửi mức thương lượng mới.');
      setDraft(null);
      await reload();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Không thể gửi thương lượng.',
      );
    } finally {
      setBusy('');
    }
  }

  return (
    <section className="space-y-5">
      {isClient && jobs.length > 0 && (
        <div className="ml-auto w-full space-y-2 sm:max-w-sm">
          <Label htmlFor="proposal-job-select">{en ? 'Project' : 'Dự án'}</Label>
          <Select value={jobId} onValueChange={(value) => {
            if (!value) return;
            setJobId(value);
            void loadForJob(value);
          }}>
            <SelectTrigger id="proposal-job-select"><SelectValue /></SelectTrigger>
            <SelectContent>{jobs.map((job) => <SelectItem key={job.id} value={job.id}>{job.title}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      )}
      {error && <ToastFeedback message={error} type="error" />}
      {notice && <ToastFeedback message={notice} type="success" />}
      {isClient && jobs.length === 0 && (
        <Card className="rounded-xl border-dashed shadow-none">
          <CardHeader><CardTitle className="text-base">{en ? 'No freelance projects yet' : 'Chưa có dự án freelance'}</CardTitle><CardDescription>{en ? 'Create a project to receive proposals from freelancers.' : 'Tạo dự án để nhận đề xuất từ freelancer.'}</CardDescription></CardHeader>
          <CardContent><Button asChild><Link href="/dashboard?tab=jobs&create=job">{en ? 'Create a project' : 'Tạo dự án'}</Link></Button></CardContent>
        </Card>
      )}
      {proposals.length === 0 && (!isClient || jobs.length > 0) && (
        <Card className="rounded-xl border-dashed shadow-none">
          <CardHeader><CardTitle className="text-base">{en ? 'No proposals yet' : 'Chưa có đề xuất'}</CardTitle><CardDescription>{isClient ? (en ? 'Proposals will appear here when freelancers apply.' : 'Hồ sơ sẽ xuất hiện tại đây khi freelancer gửi đề xuất.') : (en ? 'Browse projects that match your skills and send your first proposal.' : 'Tìm dự án phù hợp với kỹ năng và gửi đề xuất đầu tiên.')}</CardDescription></CardHeader>
          {!isClient && <CardContent><Button asChild variant="outline"><Link href="/jobs">{en ? 'Browse projects' : 'Khám phá dự án'}</Link></Button></CardContent>}
        </Card>
      )}
      <div className="space-y-3">
        {proposals.map((proposal) => {
          const offer = proposal.offers?.[0];
          const currentSender =
            offer?.senderUserId ?? proposal.freelancer?.userId;
          const canAccept =
            currentSender !== userId &&
            ['PENDING', 'SHORTLISTED'].includes(proposal.status);
          const canNegotiate =
            currentSender !== userId &&
            ['PENDING', 'SHORTLISTED'].includes(proposal.status);
          const canWithdraw =
            !isClient && ['PENDING', 'SHORTLISTED'].includes(proposal.status);
          const canReview =
            isClient && ['PENDING', 'SHORTLISTED'].includes(proposal.status);
          return (
            <Card className="gap-0 rounded-xl py-0 shadow-none" key={proposal.id}>
              <CardHeader className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={proposal.status === 'ACCEPTED' ? 'default' : proposal.status === 'DECLINED' || proposal.status === 'WITHDRAWN' ? 'destructive' : 'secondary'}>{proposalStatusLabel(proposal.status, en)}</Badge>
                  </div>
                  <CardTitle className="mt-3 text-base">{proposal.job.title}</CardTitle>
                  <CardDescription className="mt-1">{isClient ? (proposal.freelancer?.headline ?? (en ? 'Freelancer' : 'Freelancer')) : (proposal.job.client?.companyName ?? (en ? 'Employer' : 'Nhà tuyển dụng'))}</CardDescription>
                </div>
                <div className="shrink-0 sm:text-right">
                  <p className="m-0 text-xs text-muted-foreground">{en ? 'Proposed budget' : 'Ngân sách đề xuất'}</p>
                  <p className="mb-0 mt-1 text-lg font-semibold tabular-nums text-foreground">{formatMoney(offer?.amount ?? proposal.bidAmount, proposal.currency)}</p>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 px-4 pb-4 sm:px-5 sm:pb-5">
                <p className="m-0 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{proposal.coverLetter}</p>
                {offer && (
                  <div className="rounded-lg border bg-muted/40 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="m-0 text-sm font-medium text-foreground">{en ? `Offer ${offer.version}` : `Mức đề xuất ${offer.version}`}</p>
                      <span className="text-xs text-muted-foreground">{new Intl.DateTimeFormat(en ? 'en-US' : 'vi-VN', { dateStyle: 'medium' }).format(new Date(offer.createdAt))}</span>
                    </div>
                    <p className="mb-0 mt-2 text-sm text-muted-foreground">{offer.message}</p>
                  </div>
                )}
                <div className="flex flex-wrap gap-2 border-t pt-4">
                  {canAccept && <Button disabled={busy === proposal.id} onClick={() => void mutate(proposal, 'accept')}>{isClient ? (en ? 'Accept and create contract' : 'Chấp nhận và tạo hợp đồng') : (en ? 'Accept offer' : 'Chấp nhận đề nghị')}</Button>}
                  {canNegotiate && <Button variant="outline" disabled={busy === proposal.id} onClick={() => setDraft({ proposalId: proposal.id, amount: String(offer?.amount ?? proposal.bidAmount), message: '' })}>{en ? 'Counter-offer' : 'Gửi thương lượng'}</Button>}
                  {canReview && <Button variant="outline" disabled={busy === proposal.id || proposal.status === 'SHORTLISTED'} onClick={() => void mutate(proposal, 'shortlist')}>{en ? 'Shortlist' : 'Đưa vào danh sách ngắn'}</Button>}
                  {canReview && <Button variant="ghost" disabled={busy === proposal.id} onClick={() => void mutate(proposal, 'decline')}>{en ? 'Decline' : 'Từ chối'}</Button>}
                  {canWithdraw && <Button variant="ghost" disabled={busy === proposal.id} onClick={() => void mutate(proposal, 'withdraw')}>{en ? 'Withdraw proposal' : 'Rút đề xuất'}</Button>}
                </div>
                {draft?.proposalId === proposal.id && (
                  <form className="grid gap-4 rounded-lg border bg-muted/20 p-4 sm:grid-cols-2" onSubmit={(event) => void sendCounter(event)}>
                    <div className="space-y-2"><Label htmlFor={`counter-amount-${proposal.id}`}>{en ? `Amount (${proposal.currency})` : `Mức giá (${proposal.currency})`}</Label><Input id={`counter-amount-${proposal.id}`} type="number" min="1" max="1000000" step="any" required value={draft.amount} onChange={(event) => setDraft({ ...draft, amount: event.target.value })} /></div>
                    <div className="space-y-2"><Label htmlFor={`counter-message-${proposal.id}`}>{en ? 'Message' : 'Lời nhắn'}</Label><Textarea id={`counter-message-${proposal.id}`} minLength={10} maxLength={1000} required rows={3} value={draft.message} onChange={(event) => setDraft({ ...draft, message: event.target.value })} placeholder={en ? 'Explain the scope or your proposed adjustment.' : 'Nêu rõ phạm vi hoặc lý do điều chỉnh mức giá.'} /></div>
                    <div className="flex flex-wrap gap-2 sm:col-span-2"><Button disabled={busy === proposal.id}>{busy === proposal.id ? (en ? 'Sending…' : 'Đang gửi…') : (en ? 'Send counter-offer' : 'Gửi đề xuất mới')}</Button><Button type="button" variant="outline" onClick={() => setDraft(null)}>{en ? 'Cancel' : 'Hủy'}</Button></div>
                  </form>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}

export function SavedJobsWorkspace() {
  const locale = useLocale();
  const en = locale === 'en';
  const [items, setItems] = useState<SavedJob[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await clientApi<Page<SavedJob> | SavedJob[]>(
        '/jobs/saved?limit=100',
      );
      setItems(Array.isArray(result) ? result : (result.items ?? []));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not load saved jobs.'
            : 'Không thể tải việc đã lưu.',
      );
    } finally {
      setLoading(false);
    }
  }, [en]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  async function remove(jobId: string) {
    setBusyId(jobId);
    setError('');
    try {
      await clientApi(`/jobs/${jobId}/save`, { method: 'DELETE' });
      setItems((current) => current.filter((item) => item.job.id !== jobId));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not remove this job from saved jobs.'
            : 'Không thể bỏ lưu tin.',
      );
    } finally {
      setBusyId('');
    }
  }
  return (
    <section className={dashboardClasses("section workspace")}>
      <div className="flex justify-end">
        <Link className={dashboardClasses("button soft")} href="/jobs">
          {en ? 'Find jobs' : 'Tìm việc'}
        </Link>
      </div>
      <ErrorNotice message={error} />
      {loading ? (
        <div aria-busy="true" aria-live="polite" className="space-y-3">
          <p className="sr-only">{en ? 'Loading saved jobs' : 'Đang tải việc đã lưu'}</p>
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="space-y-3 rounded-lg border border-border bg-card p-5">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          ))}
        </div>
      ) : items.length ? (
        <div className={dashboardClasses("workspace-list")}>
          {items.map(({ job, createdAt }) => (
            <article className={dashboardClasses("panel saved-job-row")} key={job.id}>
              <div>
                <span className={dashboardClasses("pill")}>
                  {job.category === 'EMPLOYMENT'
                    ? (en ? 'Employment' : 'Tuyển dụng')
                    : 'Freelance'}
                </span>
                <h3>
                  <Link href={`/jobs/${job.id}`}>{job.title}</Link>
                </h3>
                <p className={dashboardClasses("muted")}>
                  {job.client?.companyName ?? (en ? 'Employer' : 'Nhà tuyển dụng')} ·{' '}
                  {en ? 'Saved' : 'Đã lưu'}{' '}
                  {new Date(createdAt).toLocaleDateString(en ? 'en-US' : 'vi-VN')}
                </p>
                <strong>
                  {formatMoney(job.salaryMin ?? job.budgetMin, job.currency)}
                  {(job.salaryMax ?? job.budgetMax)
                    ? ` – ${formatMoney(job.salaryMax ?? job.budgetMax, job.currency)}`
                    : ''}
                </strong>
              </div>
              <div className={dashboardClasses("workspace-actions")}>
                <Link className={dashboardClasses("button primary")} href={`/jobs/${job.id}`}>
                  {en ? 'View details' : 'Xem chi tiết'}
                </Link>
                <button
                  type="button"
                  className={dashboardClasses("button")}
                  disabled={busyId === job.id}
                  aria-busy={busyId === job.id}
                  onClick={() => void remove(job.id)}
                >
                  {busyId === job.id
                    ? (en ? 'Removing…' : 'Đang bỏ lưu…')
                    : (en ? 'Remove saved job' : 'Bỏ lưu')}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : error ? (
        <div className={dashboardClasses("panel empty-state")} role="alert">
          <h3>{en ? 'Saved jobs could not be loaded' : 'Chưa tải được việc đã lưu'}</h3>
          <p className={dashboardClasses("muted")}>
            {en
              ? 'Check your connection and try again.'
              : 'Kiểm tra kết nối rồi thử tải lại danh sách.'}
          </p>
          <button
            type="button"
            className={dashboardClasses("button primary")}
            onClick={() => void load()}
          >
            {en ? 'Try again' : 'Thử lại'}
          </button>
        </div>
      ) : (
        <div className={dashboardClasses("panel empty-state")}>
          <h3>{en ? 'No saved jobs yet' : 'Chưa lưu cơ hội nào'}</h3>
          <p className={dashboardClasses("muted")}>
            {en
              ? 'Save interesting roles so you can return to them later.'
              : 'Lưu các vị trí phù hợp để quay lại bất cứ lúc nào.'}
          </p>
          <Link className={dashboardClasses("button primary")} href="/jobs">
            {en ? 'Browse jobs' : 'Khám phá việc làm'}
          </Link>
        </div>
      )}
    </section>
  );
}

export function MyJobsWorkspace({ activeMode }: { activeMode: string }) {
  const locale = useLocale();
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const isClient = activeMode === 'CLIENT';
  async function load() {
    try {
      const page = await clientApi<Page<JobSummary>>('/jobs/mine?limit=100');
      setJobs(page.items ?? []);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Không thể tải tin của bạn.',
      );
    }
  }
  useEffect(() => {
    if (isClient) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void load();
    }
  }, [isClient]);
  async function transition(job: JobSummary, action: 'publish' | 'cancel') {
    setBusyId(job.id);
    setError('');
    try {
      await clientApi(`/jobs/${job.id}/${action}`, { method: 'POST' });
      setJobs((current) =>
        current.map((item) =>
          item.id === job.id
            ? { ...item, status: action === 'publish' ? 'OPEN' : 'CANCELLED' }
            : item,
        ),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Không thể cập nhật tin.',
      );
    } finally {
      setBusyId('');
    }
  }
  return (
    <section className={dashboardClasses("section workspace")}>
      {isClient && (
        <div className="flex justify-end">
          <Link className={dashboardClasses("button primary")} href="/dashboard?tab=jobs&create=job">
            Đăng tin mới
          </Link>
        </div>
      )}
      <ErrorNotice message={error} />
      {!isClient ? (
        <div className={dashboardClasses("panel empty-state")}>
          <h3>Khu vực nhà tuyển dụng</h3>
          <p className={dashboardClasses("muted")}>
            Chuyển sang chế độ nhà tuyển dụng để tạo và quản lý tin của bạn.
          </p>
        </div>
      ) : jobs.length ? (
        <div className={dashboardClasses("workspace-list")}>
          {jobs.map((job) => (
            <article className={dashboardClasses("panel saved-job-row")} key={job.id}>
              <div>
                <span className={dashboardClasses("pill")}>
                  {job.category === 'EMPLOYMENT' ? 'Tuyển dụng' : 'Freelance'} ·{' '}
                  {statusLabel(job.status, locale)}
                </span>
                <h3>{job.title}</h3>
                <p className={dashboardClasses("muted")}>
                  {job.client?.companyName ?? 'Hồ sơ doanh nghiệp'} ·{' '}
                  {job.category === 'EMPLOYMENT'
                    ? (job.salaryMin ?? job.salaryMax)
                      ? formatMoney(
                          job.salaryMin ?? job.salaryMax,
                          job.currency,
                        )
                      : 'Mức lương thỏa thuận'
                    : formatMoney(job.budgetMin ?? job.budgetMax, job.currency)}
                </p>
              </div>
              <div className={dashboardClasses("workspace-actions")}>
                {job.status === 'OPEN' && (
                  <Link className={dashboardClasses("button soft")} href={`/jobs/${job.id}`}>
                    Xem tin
                  </Link>
                )}
                {job.status === 'DRAFT' && (
                  <button
                    className={dashboardClasses("button primary")}
                    disabled={busyId === job.id}
                    onClick={() => void transition(job, 'publish')}
                  >
                    Đăng tin
                  </button>
                )}
                {['OPEN', 'DRAFT'].includes(job.status) && (
                  <button
                    className={dashboardClasses("button")}
                    disabled={busyId === job.id}
                    onClick={() => void transition(job, 'cancel')}
                  >
                    Đóng tin
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className={dashboardClasses("panel empty-state")}>
          <h3>Bắt đầu tạo cơ hội</h3>
          <p className={dashboardClasses("muted")}>
            Đăng vị trí tuyển dụng hoặc dự án freelance để kết nối với ứng viên
            phù hợp.
          </p>
          <Link className={dashboardClasses("button primary")} href="/dashboard?tab=jobs&create=job">
            Tạo tin đầu tiên
          </Link>
        </div>
      )}
    </section>
  );
}

type PortfolioItem = {
  id: string;
  title: string;
  description: string;
  url: string;
  skills: string[];
};

export function PortfolioWorkspace() {
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [draft, setDraft] = useState({
    title: '',
    description: '',
    url: '',
    skills: '',
  });
  const [editingId, setEditingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const result = await clientApi<PortfolioItem[]>(
        '/profiles/freelancer/portfolio',
      );
      setItems(result);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Không thể tải portfolio.',
      );
    }
  }
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    const payload = {
      ...draft,
      skills: draft.skills
        .split(',')
        .map((skill) => skill.trim())
        .filter(Boolean),
    };
    try {
      const route = editingId
        ? `/profiles/freelancer/portfolio/${editingId}`
        : '/profiles/freelancer/portfolio';
      const saved = await clientApi<PortfolioItem>(route, {
        method: editingId ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      setItems((current) =>
        editingId
          ? current.map((item) => (item.id === editingId ? saved : item))
          : [saved, ...current],
      );
      setDraft({ title: '', description: '', url: '', skills: '' });
      setEditingId('');
      setNotice('Portfolio đã được lưu.');
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Không thể lưu portfolio.',
      );
    } finally {
      setBusy(false);
    }
  }

  function edit(item: PortfolioItem) {
    setEditingId(item.id);
    setDraft({
      title: item.title,
      description: item.description,
      url: item.url,
      skills: item.skills.join(', '),
    });
    setError('');
    setNotice('');
  }

  async function remove(id: string) {
    setBusy(true);
    setError('');
    try {
      await clientApi(`/profiles/freelancer/portfolio/${id}`, {
        method: 'DELETE',
      });
      setItems((current) => current.filter((item) => item.id !== id));
      if (editingId === id) {
        setEditingId('');
        setDraft({ title: '', description: '', url: '', skills: '' });
      }
      setNotice('Đã xóa sản phẩm portfolio.');
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Không thể xóa portfolio.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={dashboardClasses("panel portfolio-workspace")}>
      <ErrorNotice message={error} />
      {notice && <ToastFeedback message={notice} type="success" />}
      <form className={dashboardClasses("portfolio-form")} onSubmit={(event) => void save(event)}>
        <label className={dashboardClasses("field")}>
          Tên sản phẩm
          <input
            required
            minLength={2}
            maxLength={160}
            value={draft.title}
            onChange={(event) =>
              setDraft({ ...draft, title: event.target.value })
            }
          />
        </label>
        <label className={dashboardClasses("field")}>
          Mô tả
          <textarea
            required
            maxLength={2000}
            rows={3}
            value={draft.description}
            onChange={(event) =>
              setDraft({ ...draft, description: event.target.value })
            }
          />
        </label>
        <label className={dashboardClasses("field")}>
          Liên kết sản phẩm
          <input
            type="url"
            required
            value={draft.url}
            onChange={(event) =>
              setDraft({ ...draft, url: event.target.value })
            }
            placeholder="https://…"
          />
        </label>
        <label className={dashboardClasses("field")}>
          Kỹ năng
          <input
            value={draft.skills}
            onChange={(event) =>
              setDraft({ ...draft, skills: event.target.value })
            }
            placeholder="React, TypeScript, PostgreSQL"
          />
        </label>
        <div className={dashboardClasses("workspace-actions")}>
          <button className={dashboardClasses("button primary")} disabled={busy}>
            {editingId ? 'Lưu chỉnh sửa' : 'Thêm vào portfolio'}
          </button>
          {editingId && (
            <button
              className={dashboardClasses("button")}
              type="button"
              onClick={() => {
                setEditingId('');
                setDraft({ title: '', description: '', url: '', skills: '' });
              }}
            >
              Hủy sửa
            </button>
          )}
        </div>
      </form>
      {items.length > 0 ? (
        <div className={dashboardClasses("portfolio-list")}>
          {items.map((item) => (
            <article className={dashboardClasses("portfolio-card")} key={item.id}>
              <div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <div>
                  {item.skills.map((skill) => (
                    <span className={dashboardClasses("tag")} key={skill}>
                      {skill}
                    </span>
                  ))}
                </div>
                <a href={item.url} target="_blank" rel="noreferrer">
                  Mở sản phẩm ↗
                </a>
              </div>
              <div className={dashboardClasses("workspace-actions")}>
                <button className={dashboardClasses("button soft")} onClick={() => edit(item)}>
                  Chỉnh sửa
                </button>
                <button
                  className={dashboardClasses("button")}
                  disabled={busy}
                  onClick={() => void remove(item.id)}
                >
                  Xóa
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className={dashboardClasses("muted")}>
          Chưa có sản phẩm. Thêm một sản phẩm để làm nổi bật kinh nghiệm thực
          tế.
        </p>
      )}
    </section>
  );
}

export function NotificationWorkspace() {
  const locale = useLocale();
  const en = locale === 'en';
  const t = useTranslations('notifications');
  const [items, setItems] = useState<Notification[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [showUnread, setShowUnread] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const unreadCount = items.filter((item) => !item.readAt).length;
  const visibleItems = showUnread ? items.filter((item) => !item.readAt) : items;
  const typeLabels: Record<string, [string, string]> = {
    NEW_MESSAGE: ['Tin nhắn mới', 'New message'],
    NEW_PROPOSAL: ['Có đề xuất mới', 'New proposal'],
    PROPOSAL_COUNTER_OFFER: ['Có đề nghị điều chỉnh', 'Counter-offer received'],
    PROPOSAL_ACCEPTED: ['Đề xuất được chấp nhận', 'Proposal accepted'],
    PROPOSAL_DECLINED: ['Đề xuất chưa được chọn', 'Proposal not selected'],
    PROPOSAL_SHORTLISTED: ['Đề xuất vào danh sách rút gọn', 'Proposal shortlisted'],
    PROPOSAL_WITHDRAWN: ['Đề xuất đã được rút lại', 'Proposal withdrawn'],
    CONTRACT_CREATED: ['Hợp đồng mới', 'New contract'],
    CONTRACT_COMPLETED: ['Hợp đồng đã hoàn thành', 'Contract completed'],
    CONTRACT_CANCELLATION_REQUESTED: ['Có yêu cầu kết thúc hợp đồng', 'Contract cancellation requested'],
    CONTRACT_CANCELLED: ['Hợp đồng đã kết thúc', 'Contract cancelled'],
    CONTRACT_CANCELLATION_REJECTED: ['Yêu cầu kết thúc hợp đồng bị từ chối', 'Cancellation request declined'],
    MILESTONE_SUBMITTED: ['Đã gửi hạng mục để duyệt', 'Milestone submitted for review'],
    MILESTONE_FUNDED: ['Hạng mục đã được cấp ngân sách', 'Milestone funded'],
    MILESTONE_REFUNDED: ['Khoản tiền hạng mục đã hoàn lại', 'Milestone refunded'],
    MILESTONE_RELEASED: ['Đã thanh toán hạng mục', 'Milestone payment released'],
    TIME_ENTRY_SUBMITTED: ['Đã gửi bảng chấm công', 'Time entry submitted'],
    TIME_ENTRY_PAID: ['Bảng chấm công đã được thanh toán', 'Time entry paid'],
    TIME_ENTRY_REJECTED: ['Bảng chấm công cần được xem lại', 'Time entry needs review'],
    NEW_REVIEW: ['Bạn nhận được đánh giá mới', 'New review received'],
  };
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await clientApi<Notification[]>('/notifications'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  async function markRead(id: string) {
    setBusyId(id);
    try {
      await clientApi(`/notifications/${id}/read`, { method: 'PATCH' });
      setItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, readAt: new Date().toISOString() } : item,
        ),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t('updateError'),
      );
    } finally {
      setBusyId(null);
    }
  }
  return (
    <section className={dashboardClasses('section workspace')} aria-labelledby="notifications-heading">
      <header className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Bell aria-hidden="true" className="size-5" /></span>
          <div>
            <h2 id="notifications-heading" className="text-xl font-semibold tracking-tight">{t('title')}</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t('intro')}</p>
            <p className="mt-2 text-xs font-medium text-muted-foreground">{t('unreadCount', { count: unreadCount })}</p>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => void load()} disabled={loading} aria-label={t('refresh')}>
          <RefreshCw aria-hidden="true" className={`size-4 ${loading ? 'animate-spin' : ''}`} />{t('refresh')}
        </Button>
      </header>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('filter')}>
        <Button type="button" size="sm" aria-pressed={!showUnread} variant={!showUnread ? 'default' : 'outline'} onClick={() => setShowUnread(false)}>{t('all')}<span className="ml-1 rounded-full bg-background/20 px-1.5 text-xs">{items.length}</span></Button>
        <Button type="button" size="sm" aria-pressed={showUnread} variant={showUnread ? 'default' : 'outline'} onClick={() => setShowUnread(true)}>{t('unread')}<span className="ml-1 rounded-full bg-background/20 px-1.5 text-xs">{unreadCount}</span></Button>
      </div>
      <ErrorNotice message={error} />
      {loading ? (
        <div className="grid gap-3" role="status" aria-label={t('loading')}>
          <span className="sr-only">{t('loading')}</span>
          <div className="rounded-xl border bg-card p-5"><div className="mb-4 flex items-center gap-3"><Skeleton className="size-10 rounded-full" /><div className="grid flex-1 gap-2"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-64 max-w-full" /></div></div><Skeleton className="h-4 w-full" /><Skeleton className="mt-2 h-4 w-3/4" /><Skeleton className="mt-4 h-3 w-28" /></div>
          <div className="rounded-xl border bg-card p-5"><div className="mb-4 flex items-center gap-3"><Skeleton className="size-10 rounded-full" /><div className="grid flex-1 gap-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-56 max-w-full" /></div></div><Skeleton className="h-4 w-full" /><Skeleton className="mt-2 h-4 w-2/3" /><Skeleton className="mt-4 h-3 w-28" /></div>
        </div>
      ) : error && items.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-xl border border-destructive/25 bg-destructive/[0.035] px-5 py-10 text-center" role="alert">
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive"><AlertCircle aria-hidden="true" className="size-6" /></span>
          <div><h3 className="font-semibold">{t('errorTitle')}</h3><p className="mt-1 max-w-md text-sm text-muted-foreground">{t('errorDescription')}</p></div>
          <Button type="button" variant="outline" onClick={() => void load()}><RefreshCw aria-hidden="true" className="size-4" />{t('retry')}</Button>
        </div>
      ) : visibleItems.length ? (
        <div className="grid gap-3" aria-live="polite">
          {visibleItems.map((item) => (
            <article
              className={`rounded-xl border p-4 transition-colors sm:p-5 ${item.readAt ? 'bg-card' : 'border-primary/30 bg-primary/[0.035]'}`}
              key={item.id}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground"><Bell aria-hidden="true" className="size-3.5" />{typeLabels[item.type]?.[en ? 1 : 0] ?? t('category')}</span>
                    {item.readAt ? <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><CircleCheck aria-hidden="true" className="size-3.5" />{t('markedRead')}</span> : <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary"><span className="size-1.5 rounded-full bg-primary" />{t('unread')}</span>}
                  </div>
                  <h3 className="text-base font-semibold leading-6">{typeLabels[item.type]?.[en ? 1 : 0] ?? item.title}</h3>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">{notificationBody(item.type, item.body, en)}</p>
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground"><Clock3 aria-hidden="true" className="size-3.5" /><span className="sr-only">{t('received')}: </span><time dateTime={item.createdAt}>{new Intl.DateTimeFormat(en ? 'en-US' : 'vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.createdAt))}</time></p>
                </div>
                {!item.readAt && <Button type="button" size="sm" variant="outline" disabled={busyId === item.id} onClick={() => void markRead(item.id)}><Check aria-hidden="true" className="size-4" />{t('markRead')}</Button>}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="grid justify-items-center gap-2 rounded-xl border border-dashed bg-card px-5 py-12 text-center">
          <span className="mb-1 inline-flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground"><Inbox aria-hidden="true" className="size-6" /></span>
          <h3 className="font-semibold">{t('emptyTitle')}</h3>
          <p className="max-w-md text-sm text-muted-foreground">{showUnread ? t('emptyUnread') : t('emptyAll')}</p>
        </div>
      )}
    </section>
  );
}
