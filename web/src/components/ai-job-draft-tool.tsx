'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { BriefcaseBusiness, Clipboard, LoaderCircle, Sparkles } from 'lucide-react';
import { ToastFeedback } from '@/components/toast-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { getAiWorkspaceCopy } from '@/components/ai-workspace-copy';
import { clientApi } from '@/lib/client-api';
import { AI_JOB_DRAFT_HANDOFF_KEY } from '@/lib/ai-job-draft-handoff';

type JobDraft = { title: string; description: string; skills: string[] };

/** Soạn nội dung tuyển dụng thành bản nháp để nhà tuyển dụng duyệt trước khi đăng. */
export function AiJobDraftTool({
  enabled,
  locale,
}: {
  enabled: boolean;
  locale: string;
}) {
  const copy = getAiWorkspaceCopy(locale).draft;
  const en = locale === 'en';
  const router = useRouter();
  const [draft, setDraft] = useState<JobDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const role = String(form.get('draftRole') ?? '').trim();
    const requirements = String(form.get('requirements') ?? '').trim();
    if (role.length < 2 || role.length > 120 || requirements.length < 20 || requirements.length > 4000) {
      setError(copy.validation);
      setNotice('');
      return;
    }

    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await clientApi<JobDraft>('/ai/job-drafts', {
        method: 'POST',
        body: JSON.stringify({ role, requirements, locale: en ? 'en' : 'vi' }),
      });
      setDraft(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.createFailed);
    } finally {
      setBusy(false);
    }
  }

  async function copyDraft() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(`${draft.title}\n\n${draft.description}`);
      setError('');
      setNotice(copy.copied);
    } catch {
      setNotice('');
      setError(copy.unsupportedClipboard);
    }
  }

  function useDraftInJobPost() {
    if (!draft) return;
    try {
      window.sessionStorage.setItem(AI_JOB_DRAFT_HANDOFF_KEY, JSON.stringify(draft));
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'jobs');
      url.searchParams.set('create', 'job');
      router.push(`${url.pathname}${url.search}${url.hash}`, { scroll: false });
    } catch {
      setNotice('');
      setError(copy.useFailed);
    }
  }

  return (
    <Card className="rounded-2xl shadow-none">
      <CardHeader>
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><BriefcaseBusiness aria-hidden="true" className="size-5" /></span>
          <div><CardTitle className="text-base">{copy.title}</CardTitle><CardDescription className="mt-1 leading-5">{copy.description}</CardDescription></div>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {error && <ToastFeedback message={error} type="error" />}
        {notice && <ToastFeedback message={notice} type="success" />}
        <form onSubmit={(event) => void createDraft(event)} className="grid gap-4 rounded-xl bg-muted/25 p-4 lg:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="ai-draft-role">{copy.position}</Label><Input id="ai-draft-role" name="draftRole" minLength={2} maxLength={120} required /></div>
          <div className="space-y-2 lg:row-span-2"><Label htmlFor="ai-draft-requirements">{copy.requirements}</Label><Textarea id="ai-draft-requirements" name="requirements" rows={6} minLength={20} maxLength={4000} required placeholder={copy.requirementsHint} /><p className="text-xs leading-5 text-muted-foreground">{copy.validation}</p></div>
          <div className="flex items-end"><Button type="submit" disabled={!enabled || busy}>
            {busy ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Sparkles aria-hidden="true" className="size-4" />}
            {busy ? copy.creating : copy.create}
          </Button></div>
        </form>

        {draft && (
          <article className="space-y-4 rounded-xl border p-4" aria-live="polite">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div><Badge variant="secondary" className="mb-2">{copy.editable}</Badge><h3 className="text-lg font-semibold">{draft.title}</h3></div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={useDraftInJobPost}><BriefcaseBusiness aria-hidden="true" className="size-4" />{copy.useInJobPost}</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => void copyDraft()}><Clipboard aria-hidden="true" className="size-4" />{copy.copy}</Button>
              </div>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{draft.description}</p>
            {!!draft.skills?.length && <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium">{copy.skills}:</span>{draft.skills.map((skill) => <Badge key={skill} variant="outline">{skill}</Badge>)}</div>}
            <p className="text-xs text-muted-foreground">{en ? 'Review and edit this draft before using it.' : 'Hãy rà soát và chỉnh sửa bản nháp trước khi sử dụng.'}</p>
          </article>
        )}
      </CardContent>
    </Card>
  );
}
