'use client';

import { ToastFeedback } from '@/components/toast-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { clientApi } from '@/lib/client-api';
import { statusLabel as formatStatusLabel } from '@/lib/status-labels';
import { useLocale } from 'next-intl';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, BookOpenCheck, BriefcaseBusiness, CheckCircle2, ChevronDown, CircleHelp, Clock3, LoaderCircle, RefreshCw, Route, Sparkles, Target, WandSparkles } from 'lucide-react';

type Recommendation = { job: { id: string; title: string; currency?: string; budgetMin?: number | string | null; salaryMin?: number | string | null; client?: { companyName?: string } }; score: number; reason: string; matchedSkills?: string[] };
type Roadmap = { id: string; title: string; items: { title: string; skill: string; durationWeeks: number; outcome: string; resourceUrl?: string }[]; createdAt: string };
type AssessedSkill = { name: string; level: number; confidence: number; evidence: string };
type SkillAssessment = { skills?: AssessedSkill[]; missingSkills?: string[]; advice?: string[] };
type Analysis = { id: string; task: string; status: string; inputSummary: string; result: Record<string, unknown> | null; createdAt: string };

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normalizeRoadmaps(value: unknown): Roadmap[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry, index) => {
    const row = record(entry);
    if (!row || typeof row.title !== 'string') return [];
    const items = Array.isArray(row.items)
      ? row.items.flatMap((rawItem) => {
          const item = record(rawItem);
          if (!item || typeof item.title !== 'string') return [];
          return [{
            title: item.title,
            skill: typeof item.skill === 'string' ? item.skill : '',
            durationWeeks: typeof item.durationWeeks === 'number' ? item.durationWeeks : 1,
            outcome: typeof item.outcome === 'string' ? item.outcome : '',
            ...(typeof item.resourceUrl === 'string' ? { resourceUrl: item.resourceUrl } : {}),
          }];
        })
      : [];
    return [{
      id: typeof row.id === 'string' ? row.id : `roadmap-${index}`,
      title: row.title,
      items,
      createdAt: typeof row.createdAt === 'string' ? row.createdAt : new Date(0).toISOString(),
    }];
  });
}

function normalizeRecommendations(value: unknown): Recommendation[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const row = record(entry);
    const job = record(row?.job);
    if (!row || !job || typeof job.id !== 'string' || typeof job.title !== 'string') return [];
    return [{
      job: {
        id: job.id,
        title: job.title,
        ...(typeof job.currency === 'string' ? { currency: job.currency } : {}),
        ...(typeof job.budgetMin === 'string' || typeof job.budgetMin === 'number' || job.budgetMin === null ? { budgetMin: job.budgetMin } : {}),
        ...(typeof job.salaryMin === 'string' || typeof job.salaryMin === 'number' || job.salaryMin === null ? { salaryMin: job.salaryMin } : {}),
        client: record(job.client) && typeof record(job.client)?.companyName === 'string'
          ? { companyName: record(job.client)?.companyName as string }
          : undefined,
      },
      score: typeof row.score === 'number' && Number.isFinite(row.score) ? Math.max(0, Math.min(100, row.score)) : 0,
      reason: typeof row.reason === 'string' ? row.reason : '',
      matchedSkills: Array.isArray(row.matchedSkills) ? row.matchedSkills.filter((skill): skill is string => typeof skill === 'string') : [],
    }];
  });
}

function normalizeHistory(value: unknown): Analysis[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry, index) => {
    const row = record(entry);
    if (!row) return [];
    return [{
      id: typeof row.id === 'string' ? row.id : `analysis-${index}`,
      task: typeof row.task === 'string' ? row.task : 'AI_TASK',
      status: typeof row.status === 'string' ? row.status : 'PENDING',
      inputSummary: typeof row.inputSummary === 'string' ? row.inputSummary : '',
      result: record(row.result),
      createdAt: typeof row.createdAt === 'string' ? row.createdAt : new Date(0).toISOString(),
    }];
  });
}

const cardClass = 'rounded-xl shadow-none';

export function AiInsights({ enabled }: { enabled: boolean }) {
  const locale = useLocale();
  const en = locale === 'en';
  const [targetRole, setTargetRole] = useState('Product Designer');
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [source, setSource] = useState('');
  const [rationale, setRationale] = useState('');
  const [skillAssessment, setSkillAssessment] = useState<SkillAssessment | null>(null);
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [history, setHistory] = useState<Analysis[]>([]);
  const [editingId, setEditingId] = useState('');
  const [editJson, setEditJson] = useState('');
  const [busy, setBusy] = useState('');
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const copy = en ? {
    title: 'Skills and career roadmap', intro: 'Build from your actual profile, compare it with open roles, and save a learning plan you can follow.', assessment: 'Skills assessment', assessmentText: 'See evidence-backed strengths, skill gaps, and focused next steps.', runAssessment: 'Assess my skills', runningAssessment: 'Reviewing your profile…', level: 'Level', evidence: 'Evidence', gaps: 'Skills to build', advice: 'Suggested next steps', noEvidence: 'No evidence returned.',
    jobs: 'Recommended opportunities', jobsText: 'Real open roles ranked against the skills in your profile.', findJobs: 'Find matching jobs', searching: 'Matching open roles…', match: 'match', system: 'Profile skill match', ai: 'AI ranking', rationale: 'How this list was ranked', noJobs: 'No matching open roles found yet. Update your profile skills and check again.', viewJob: 'View role',
    roadmap: 'Learning plans', roadmapText: 'Create a practical, role-focused plan with measurable outcomes.', target: 'Role you are working toward', createRoadmap: 'Create learning plan', creating: 'Building your plan…', weeks: 'weeks', outcome: 'Outcome', resource: 'Open learning resource', noPlans: 'Your saved learning plans will appear here.',
    history: 'AI activity', historyText: 'Review recent analyses, their status, and the data used.', refresh: 'Refresh', loading: 'Loading saved activity…', noHistory: 'No AI activity yet. Run an assessment or create a plan to begin.', completed: 'Completed', failed: 'Needs attention', pending: 'In progress', viewResult: 'View result details', edit: 'Edit result', save: 'Save changes', cancel: 'Cancel', validJson: 'The result must be valid JSON.',
    consent: 'Enable AI consent above before running these tools.', loadingError: 'Unable to load saved AI activity.', assessmentDone: 'Skills assessment completed.', roadmapDone: 'Learning plan saved.', activity: 'Activity',
  } : {
    title: 'Kỹ năng và lộ trình nghề nghiệp', intro: 'Dựa trên hồ sơ thực tế, đối chiếu với việc đang tuyển và lưu kế hoạch học tập có thể theo dõi.', assessment: 'Đánh giá kỹ năng', assessmentText: 'Xem điểm mạnh có bằng chứng, kỹ năng còn thiếu và bước tiếp theo.', runAssessment: 'Đánh giá kỹ năng', runningAssessment: 'Đang rà soát hồ sơ…', level: 'Mức độ', evidence: 'Bằng chứng', gaps: 'Kỹ năng nên bổ sung', advice: 'Bước tiếp theo', noEvidence: 'Chưa có bằng chứng được trả về.',
    jobs: 'Cơ hội phù hợp', jobsText: 'Việc đang tuyển thật được xếp hạng theo kỹ năng trong hồ sơ.', findJobs: 'Tìm việc phù hợp', searching: 'Đang đối chiếu việc làm…', match: 'phù hợp', system: 'Đối chiếu kỹ năng hồ sơ', ai: 'Xếp hạng bằng AI', rationale: 'Cách xếp hạng', noJobs: 'Chưa có việc đang tuyển phù hợp. Hãy cập nhật kỹ năng trong hồ sơ rồi thử lại.', viewJob: 'Xem vị trí',
    roadmap: 'Lộ trình học tập', roadmapText: 'Tạo kế hoạch thực tế theo vị trí, kèm kết quả cần đạt.', target: 'Vị trí bạn đang hướng tới', createRoadmap: 'Tạo lộ trình học', creating: 'Đang xây dựng lộ trình…', weeks: 'tuần', outcome: 'Kết quả cần đạt', resource: 'Mở tài liệu học', noPlans: 'Lộ trình đã lưu sẽ hiển thị tại đây.',
    history: 'Hoạt động AI', historyText: 'Xem các lần phân tích gần đây, trạng thái và dữ liệu đầu vào.', refresh: 'Làm mới', loading: 'Đang tải hoạt động đã lưu…', noHistory: 'Chưa có hoạt động AI. Hãy bắt đầu bằng một lần đánh giá hoặc tạo lộ trình.', completed: 'Hoàn tất', failed: 'Cần chú ý', pending: 'Đang xử lý', viewResult: 'Xem chi tiết kết quả', edit: 'Sửa kết quả', save: 'Lưu thay đổi', cancel: 'Hủy', validJson: 'Kết quả phải là JSON hợp lệ.',
    consent: 'Bật đồng ý sử dụng AI ở phía trên trước khi chạy các công cụ này.', loadingError: 'Không thể tải hoạt động AI đã lưu.', assessmentDone: 'Đã hoàn tất đánh giá kỹ năng.', roadmapDone: 'Đã lưu lộ trình học tập.', activity: 'Hoạt động',
  };

  const refreshSaved = useCallback(async () => {
    setLoadingSaved(true);
    try {
      const [roadmapItems, historyPage] = await Promise.all([
        clientApi<unknown>('/ai/learning-roadmaps'),
        clientApi<unknown>('/ai/history?limit=30'),
      ]);
      const historyItems = record(historyPage)?.items;
      setRoadmaps(normalizeRoadmaps(roadmapItems));
      setHistory(normalizeHistory(historyItems));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.loadingError);
    } finally { setLoadingSaved(false); }
  }, [copy.loadingError]);

  useEffect(() => {
    if (!enabled) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshSaved();
  }, [enabled, refreshSaved]);

  async function perform<T>(key: string, action: () => Promise<T>, onSuccess: (result: T) => void) {
    setBusy(key); setError(''); setNotice('');
    try { const result = await action(); onSuccess(result); await refreshSaved(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : (en ? 'The AI task could not be completed.' : 'Tác vụ AI chưa thể hoàn thành.')); }
    finally { setBusy(''); }
  }

  function assessSkills() {
    void perform('skills', () => clientApi<{ result?: SkillAssessment }>(`/ai/skills/assess?locale=${en ? 'en' : 'vi'}`, { method: 'POST' }), (response) => {
      setSkillAssessment(response.result ?? response as SkillAssessment);
      setNotice(copy.assessmentDone);
    });
  }

  function loadRecommendations() {
    void perform('recommendations', () => clientApi<unknown>(`/ai/jobs/recommendations?locale=${en ? 'en' : 'vi'}`), (result) => {
      const response = record(result);
      setRecommendations(normalizeRecommendations(response?.items));
      setSource(typeof response?.source === 'string' ? response.source : 'system');
      setRationale(typeof response?.rationale === 'string' ? response.rationale : '');
    });
  }

  function createRoadmap(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void perform('roadmap', () => clientApi<Roadmap>('/ai/learning-roadmaps', { method: 'POST', body: JSON.stringify({ targetRole, locale: en ? 'en' : 'vi' }) }), () => setNotice(copy.roadmapDone));
  }

  async function saveResult() {
    if (!editingId) return;
    let result: Record<string, unknown>;
    try { result = JSON.parse(editJson) as Record<string, unknown>; }
    catch { setError(copy.validJson); return; }
    await perform('edit', () => clientApi(`/ai/history/${editingId}/result`, { method: 'PATCH', body: JSON.stringify({ result }) }), () => { setEditingId(''); setEditJson(''); });
  }

  function statusLabel(status: string) {
    return formatStatusLabel(status, locale);
  }

  const resultSkills = skillAssessment?.skills ?? [];

  return (
    <section className="space-y-5" aria-labelledby="career-growth-title">
      <header className="flex flex-col gap-3 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5"><div className="flex items-center gap-2 text-sm font-medium text-primary"><Sparkles className="size-4" />{en ? 'CAREER DEVELOPMENT' : 'PHÁT TRIỂN NGHỀ NGHIỆP'}</div><h2 id="career-growth-title" className="text-xl font-semibold tracking-tight">{copy.title}</h2><p className="max-w-3xl text-sm leading-6 text-muted-foreground">{copy.intro}</p></div>
        <Button type="button" variant="outline" size="sm" disabled={!enabled || loadingSaved} onClick={() => void refreshSaved()}><RefreshCw className={`size-4 ${loadingSaved ? 'animate-spin' : ''}`} />{copy.refresh}</Button>
      </header>
      {error && <ToastFeedback message={error} type="error" />}
      {notice && <ToastFeedback message={notice} type="success" />}
      {!enabled && <p className="rounded-lg border border-dashed bg-muted/30 px-4 py-3 text-sm text-muted-foreground" role="status">{copy.consent}</p>}

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className={cardClass}>
          <CardHeader><div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><Target className="size-5" /></span><div><CardTitle className="text-base">{copy.assessment}</CardTitle><CardDescription className="mt-1">{copy.assessmentText}</CardDescription></div></div><Button disabled={!enabled || Boolean(busy)} onClick={assessSkills} size="sm">{busy === 'skills' ? <LoaderCircle className="size-4 animate-spin" /> : <WandSparkles className="size-4" />}{busy === 'skills' ? copy.runningAssessment : copy.runAssessment}</Button></div></CardHeader>
          {skillAssessment && <CardContent className="space-y-5">
            {!!resultSkills.length && <div className="space-y-3"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">{en ? 'Skills supported by your profile' : 'Kỹ năng có trong hồ sơ'}</h3><Badge variant="outline">{resultSkills.length}</Badge></div><div className="grid gap-3 sm:grid-cols-2">{resultSkills.map((skill) => <article key={skill.name} className="space-y-2 rounded-lg border p-3"><div className="flex items-center justify-between gap-2"><h4 className="text-sm font-medium">{skill.name}</h4><span className="text-xs text-muted-foreground">{copy.level} {skill.level}/5</span></div><div className="h-1.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${skill.name}: ${skill.level} / 5`}><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, skill.level * 20))}%` }} /></div><p className="text-xs leading-5 text-muted-foreground"><span className="font-medium">{copy.evidence}: </span>{skill.evidence || copy.noEvidence}</p><p className="text-[11px] text-muted-foreground">{en ? 'Confidence' : 'Độ tin cậy'}: {Math.round(skill.confidence * 100)}%</p></article>)}</div></div>}
            <div className="grid gap-4 sm:grid-cols-2">
              {!!skillAssessment.missingSkills?.length && <div className="space-y-2"><h3 className="flex items-center gap-2 text-sm font-semibold"><ArrowUpRight className="size-4 text-primary" />{copy.gaps}</h3><div className="flex flex-wrap gap-2">{skillAssessment.missingSkills.map((skill) => <Badge variant="secondary" key={skill}>{skill}</Badge>)}</div></div>}
              {!!skillAssessment.advice?.length && <div className="space-y-2"><h3 className="flex items-center gap-2 text-sm font-semibold"><ArrowDownRight className="size-4 text-primary" />{copy.advice}</h3><ul className="space-y-2">{skillAssessment.advice.map((item, index) => <li key={`${index}-${item}`} className="flex gap-2 text-sm leading-5 text-muted-foreground"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />{item}</li>)}</ul></div>}
            </div>
          </CardContent>}
          {!skillAssessment && <CardContent><div className="flex items-center gap-3 rounded-lg border border-dashed bg-muted/20 p-4 text-sm text-muted-foreground"><CircleHelp className="size-4 shrink-0" />{en ? 'Run an assessment to see evidence-backed skill levels and suggested improvements.' : 'Chạy đánh giá để xem mức độ kỹ năng có bằng chứng và gợi ý cải thiện.'}</div></CardContent>}
        </Card>

        <Card className={cardClass}>
          <CardHeader><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><BriefcaseBusiness className="size-5" /></span><div><CardTitle className="text-base">{copy.jobs}</CardTitle><CardDescription className="mt-1">{copy.jobsText}</CardDescription></div></div><Button variant="outline" size="sm" disabled={!enabled || Boolean(busy)} onClick={loadRecommendations}>{busy === 'recommendations' ? <LoaderCircle className="size-4 animate-spin" /> : <Target className="size-4" />}{busy === 'recommendations' ? copy.searching : copy.findJobs}</Button></div></CardHeader>
          {source && <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2"><Badge variant="secondary">{source === 'system' ? copy.system : copy.ai}</Badge>{rationale && <span className="text-xs text-muted-foreground">{copy.rationale}: {rationale}</span>}</div>
            {recommendations.length ? <div className="space-y-2">{recommendations.map((item) => <Link className="group flex items-start gap-3 rounded-lg border p-3 transition-colors hover:border-primary/40 hover:bg-muted/30" href={`/jobs/${item.job.id}`} key={item.job.id}><span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-sm font-semibold text-primary">{item.score}%</span><span className="min-w-0 flex-1"><strong className="block truncate text-sm font-medium group-hover:text-primary">{item.job.title}</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">{item.job.client?.companyName ?? (en ? 'Company not listed' : 'Chưa có tên doanh nghiệp')} · {item.reason}</span>{item.matchedSkills?.length ? <span className="mt-2 flex flex-wrap gap-1.5">{item.matchedSkills.slice(0, 4).map((skill) => <Badge key={skill} variant="secondary" className="font-normal">{skill}</Badge>)}</span> : null}</span><span className="shrink-0 pt-1 text-xs text-muted-foreground">{copy.match}</span></Link>)}</div> : <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{copy.noJobs}</p>}
          </CardContent>}
          {!source && <CardContent><div className="flex items-center gap-3 rounded-lg border border-dashed bg-muted/20 p-4 text-sm text-muted-foreground"><CircleHelp className="size-4 shrink-0" />{en ? 'Search to see real open roles matched with your profile.' : 'Tìm kiếm để xem các vị trí đang tuyển được đối chiếu với hồ sơ của bạn.'}</div></CardContent>}
        </Card>
      </div>

      <Card className={cardClass}>
        <CardHeader><div className="flex items-start gap-3"><span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><Route className="size-5" /></span><div><CardTitle className="text-base">{copy.roadmap}</CardTitle><CardDescription className="mt-1">{copy.roadmapText}</CardDescription></div></div></CardHeader>
        <CardContent className="space-y-5">
          <form className="flex flex-col gap-3 rounded-lg bg-muted/30 p-3 sm:flex-row sm:items-end" onSubmit={createRoadmap}><div className="flex-1 space-y-2"><Label htmlFor="learning-target-role">{copy.target}</Label><Input id="learning-target-role" value={targetRole} onChange={(event) => setTargetRole(event.target.value)} minLength={2} maxLength={120} required /></div><Button disabled={!enabled || Boolean(busy) || targetRole.trim().length < 2}>{busy === 'roadmap' ? <LoaderCircle className="size-4 animate-spin" /> : <WandSparkles className="size-4" />}{busy === 'roadmap' ? copy.creating : copy.createRoadmap}</Button></form>
          {roadmaps.length ? <div className="grid gap-3 lg:grid-cols-2">{roadmaps.map((roadmap) => <article className="space-y-4 rounded-lg border p-4" key={roadmap.id}><div className="flex items-start justify-between gap-3"><div><Badge variant="outline" className="mb-2 gap-1"><BookOpenCheck className="size-3.5" />{en ? 'Saved plan' : 'Đã lưu'}</Badge><h3 className="font-semibold">{roadmap.title}</h3></div><span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"><Clock3 className="size-3.5" />{new Date(roadmap.createdAt).toLocaleDateString(en ? 'en-US' : 'vi-VN')}</span></div><ol className="space-y-0">{roadmap.items.map((item, index) => <li key={`${roadmap.id}-${index}`} className="relative flex gap-3 pb-4 last:pb-0"><span className="relative z-10 grid size-7 shrink-0 place-items-center rounded-full border bg-background text-xs font-medium">{index + 1}</span><span className="absolute left-[13px] top-7 h-[calc(100%-1.25rem)] w-px bg-border last:hidden" aria-hidden="true" /><span className="min-w-0 flex-1"><span className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1"><strong className="text-sm">{item.title}</strong><Badge variant="secondary" className="text-[11px]">{item.durationWeeks} {copy.weeks}</Badge></span><span className="mt-1 block text-xs font-medium text-primary">{item.skill}</span><span className="mt-1 block text-sm leading-5 text-muted-foreground"><span className="font-medium">{copy.outcome}: </span>{item.outcome}</span>{item.resourceUrl && <a href={item.resourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">{copy.resource}<ArrowUpRight className="size-3.5" /></a>}</span></li>)}</ol></article>)}</div> : <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{copy.noPlans}</p>}
        </CardContent>
      </Card>

      <Card className={cardClass}>
        <CardHeader><div className="flex items-start gap-3"><span className="grid size-10 place-items-center rounded-lg bg-muted text-muted-foreground"><Clock3 className="size-5" /></span><div><CardTitle className="text-base">{copy.history}</CardTitle><CardDescription className="mt-1">{copy.historyText}</CardDescription></div></div></CardHeader>
        <CardContent className="space-y-3">
          {loadingSaved && !history.length && <p className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />{copy.loading}</p>}
          {history.map((item) => <article className="rounded-lg border" key={item.id}>
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0 space-y-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{item.task.replaceAll('_', ' ')}</h3><Badge variant={item.status === 'COMPLETED' ? 'secondary' : item.status === 'FAILED' ? 'destructive' : 'outline'}>{statusLabel(item.status)}</Badge></div><p className="text-sm text-muted-foreground">{item.inputSummary}</p><p className="text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleString(en ? 'en-US' : 'vi-VN')}</p></div>{item.status === 'COMPLETED' && <Button variant="outline" size="sm" onClick={() => { setEditingId(editingId === item.id ? '' : item.id); setEditJson(JSON.stringify(item.result ?? {}, null, 2)); }}>{editingId === item.id ? <ChevronDown className="size-4" /> : <WandSparkles className="size-4" />}{copy.edit}</Button>}</div>
            {editingId === item.id && <div className="space-y-3 border-t bg-muted/20 p-4"><Label htmlFor={`ai-history-result-${item.id}`}>{copy.viewResult} (JSON)</Label><Textarea id={`ai-history-result-${item.id}`} rows={8} spellCheck={false} value={editJson} onChange={(event) => setEditJson(event.target.value)} className="font-mono text-xs" /><div className="flex flex-wrap gap-2"><Button size="sm" disabled={busy === 'edit'} onClick={() => void saveResult()}>{busy === 'edit' && <LoaderCircle className="size-4 animate-spin" />}{copy.save}</Button><Button size="sm" variant="outline" onClick={() => { setEditingId(''); setEditJson(''); }}>{copy.cancel}</Button></div></div>}
            {item.result && <details className="group border-t"><summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground"><span>{copy.viewResult}</span><ChevronDown className="size-4 transition-transform group-open:rotate-180" /></summary><pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words border-t bg-muted/20 p-4 text-xs leading-5">{JSON.stringify(item.result, null, 2)}</pre></details>}
          </article>)}
          {!history.length && !loadingSaved && <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{copy.noHistory}</p>}
        </CardContent>
      </Card>
    </section>
  );
}
