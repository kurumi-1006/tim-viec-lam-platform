'use client';

import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, CheckCircle2, FileText, LoaderCircle, Trash2, Upload, WandSparkles } from 'lucide-react';
import { ToastFeedback } from '@/components/toast-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { clientApi } from '@/lib/client-api';
import { getAiWorkspaceCopy } from '@/components/ai-workspace-copy';
import type { AiResume } from '@/components/ai-center-copy';

type ResumeAnalysis = {
  summary?: string;
  score?: number;
  skills?: { name: string; level: number; evidence: string }[];
  strengths?: string[];
  improvements?: string[];
};

/** Rà soát CV có trạng thái và thao tác riêng, không dùng chung state với các công cụ khác. */
export function AiResumeReviewTool({
  enabled,
  locale,
  resumes,
  onResumeChanged,
}: {
  enabled: boolean;
  locale: string;
  resumes: AiResume[];
  onResumeChanged: () => void;
}) {
  const copy = getAiWorkspaceCopy(locale).resume;
  const en = locale === 'en';
  const [busy, setBusy] = useState(false);
  const [activeResume, setActiveResume] = useState('');
  const [result, setResult] = useState<ResumeAnalysis | null>(null);
  const [resumeToDelete, setResumeToDelete] = useState<AiResume | null>(null);
  const [error, setError] = useState('');

  async function uploadResume(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = (form.elements.namedItem('file') as HTMLInputElement | null)?.files?.[0];
    if (!file || file.size > 8 * 1024 * 1024 || !/\.(pdf|docx)$/i.test(file.name)) {
      setError(copy.uploadError);
      return;
    }

    setBusy(true);
    setError('');
    try {
      await clientApi<AiResume>('/ai/resumes', {
        method: 'POST',
        body: new FormData(form),
      });
      form.reset();
      setResult(null);
      setActiveResume('');
      onResumeChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.uploadFailed);
    } finally {
      setBusy(false);
    }
  }

  async function analyzeResume(resumeId: string) {
    setBusy(true);
    setError('');
    setActiveResume(resumeId);
    try {
      const response = await clientApi<{ result?: ResumeAnalysis }>(
        `/ai/resumes/${resumeId}/analyze?locale=${en ? 'en' : 'vi'}`,
        { method: 'POST' },
      );
      setResult(response.result ?? response as ResumeAnalysis);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.analyzeFailed);
    } finally {
      setBusy(false);
    }
  }

  async function removeResume() {
    if (!resumeToDelete) return;
    const resumeId = resumeToDelete.id;
    setBusy(true);
    setError('');
    try {
      await clientApi(`/ai/resumes/${resumeId}`, { method: 'DELETE' });
      if (resumeId === activeResume) {
        setResult(null);
        setActiveResume('');
      }
      setResumeToDelete(null);
      onResumeChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.removeFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Card className="rounded-2xl shadow-none">
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <FileText aria-hidden="true" className="size-5" />
            </span>
            <div>
              <CardTitle className="text-base">{copy.title}</CardTitle>
              <CardDescription className="mt-1 leading-5">{copy.description}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {error && <ToastFeedback message={error} type="error" />}
          <form onSubmit={(event) => void uploadResume(event)} encType="multipart/form-data" className="space-y-3">
            <Label htmlFor="ai-resume-file">{copy.file}</Label>
            <label htmlFor="ai-resume-file" className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/20 px-4 py-6 text-center transition-colors hover:border-primary/50 hover:bg-primary/[0.03] focus-within:ring-2 focus-within:ring-ring">
              <Upload aria-hidden="true" className="size-5 text-primary" />
              <span className="text-sm font-medium">{copy.upload}</span>
              <span className="text-xs text-muted-foreground">{copy.supported}</span>
              <Input id="ai-resume-file" name="file" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required className="max-w-sm" />
            </label>
            <Button type="submit" disabled={!enabled || busy}>
              {busy ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Upload aria-hidden="true" className="size-4" />}
              {busy ? copy.uploading : copy.upload}
            </Button>
          </form>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{en ? 'Your resumes' : 'CV của bạn'}</h3>
              <Badge variant="outline">{resumes.length}</Badge>
            </div>
            {resumes.length ? (
              <div className="space-y-2">
                {resumes.map((resume) => (
                  <article key={resume.id} className="flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        <FileText aria-hidden="true" className="size-4" />
                      </span>
                      <span className="truncate text-sm font-medium" title={resume.fileName}>{resume.fileName}</span>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button type="button" variant="outline" size="sm" disabled={!enabled || busy} onClick={() => void analyzeResume(resume.id)}>
                        {busy && activeResume === resume.id ? <LoaderCircle className="size-4 animate-spin" /> : <WandSparkles className="size-4" />}
                        {busy && activeResume === resume.id ? copy.analyzing : copy.analyze}
                      </Button>
                      <Button type="button" variant="ghost" size="icon" aria-label={copy.remove} title={copy.remove} disabled={busy} onClick={() => setResumeToDelete(resume)}>
                        <Trash2 aria-hidden="true" className="size-4 text-muted-foreground" />
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed px-4 py-5 text-sm text-muted-foreground">{copy.empty}</p>
            )}
          </div>

          {result && (
            <section className="space-y-4 rounded-xl border bg-muted/20 p-4" aria-live="polite">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-semibold">{en ? 'Resume review' : 'Kết quả rà soát CV'}</h3>
                {typeof result.score === 'number' && <Badge className="gap-1"><Check aria-hidden="true" className="size-3.5" />{copy.score}: {result.score}/100</Badge>}
              </div>
              {result.summary && <p className="text-sm leading-6 text-muted-foreground">{result.summary}</p>}
              {!!result.skills?.length && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">{copy.skills}</h4>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {result.skills.map((skill) => (
                      <article className="rounded-lg border bg-background p-3" key={skill.name}>
                        <div className="flex justify-between gap-2 text-sm"><strong>{skill.name}</strong><span className="text-muted-foreground">{skill.level}/5</span></div>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">{skill.evidence || copy.noEvidence}</p>
                      </article>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {!!result.strengths?.length && <div><h4 className="mb-2 text-sm font-medium">{copy.strengths}</h4><ul className="space-y-2">{result.strengths.map((item, index) => <li key={`${item}-${index}`} className="flex gap-2 text-sm text-muted-foreground"><CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />{item}</li>)}</ul></div>}
                {!!result.improvements?.length && <div><h4 className="mb-2 text-sm font-medium">{copy.improvements}</h4><ul className="space-y-2">{result.improvements.map((item, index) => <li key={`${item}-${index}`} className="flex gap-2 text-sm text-muted-foreground"><ArrowRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />{item}</li>)}</ul></div>}
              </div>
            </section>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(resumeToDelete)} onOpenChange={(open) => !busy && !open && setResumeToDelete(null)}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{en ? 'Remove this resume?' : 'Xóa CV này?'}</DialogTitle>
            <DialogDescription>{copy.removeConfirm}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setResumeToDelete(null)}>{en ? 'Cancel' : 'Hủy'}</Button>
            <Button type="button" variant="destructive" disabled={busy} onClick={() => void removeResume()}>
              {busy && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
              {copy.remove}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
