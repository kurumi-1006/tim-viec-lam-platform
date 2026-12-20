'use client';

import { CheckCircle2, Sparkles, Target } from 'lucide-react';
import { AiInterviewPracticeTool } from '@/components/ai-interview-practice-tool';
import { AiJobDraftTool } from '@/components/ai-job-draft-tool';
import { AiResumeReviewTool } from '@/components/ai-resume-review-tool';
import { Badge } from '@/components/ui/badge';
import { getAiWorkspaceCopy } from '@/components/ai-workspace-copy';
import type { AiResume, AiWorkspaceTool } from '@/components/ai-center-copy';

export type { AiWorkspaceTool } from '@/components/ai-center-copy';

/** Chọn công cụ con, không chia sẻ state xử lý giữa các luồng AI khác nhau. */
export function AiWorkspace({
  enabled,
  mode,
  locale,
  resumes,
  onResumeChanged,
  tool = 'all',
  showHeader = true,
}: {
  enabled: boolean;
  mode: 'FREELANCER' | 'CLIENT';
  locale: string;
  resumes: AiResume[];
  onResumeChanged: () => void;
  tool?: AiWorkspaceTool;
  showHeader?: boolean;
}) {
  const copy = getAiWorkspaceCopy(locale);
  const candidateTools = (
    <div
      className={`grid gap-5 ${tool === 'all' ? 'xl:grid-cols-2' : ''}`}
      hidden={mode !== 'FREELANCER'}
    >
      <div hidden={tool !== 'all' && tool !== 'resume'}>
        <AiResumeReviewTool
          enabled={enabled}
          locale={locale}
          resumes={resumes}
          onResumeChanged={onResumeChanged}
        />
      </div>
      <div hidden={tool !== 'all' && tool !== 'interview'}>
        <AiInterviewPracticeTool enabled={enabled} locale={locale} />
      </div>
    </div>
  );

  return (
    <section
      className="space-y-6"
      aria-labelledby={showHeader ? 'ai-workspace-title' : undefined}
      aria-label={showHeader ? undefined : (locale === 'en' ? 'AI tool' : 'Công cụ AI')}
    >
      {showHeader && (
    <header className="flex flex-col gap-4 rounded border border-border bg-muted p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-start gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Sparkles aria-hidden="true" className="size-5" /></span>
            <div className="space-y-1">
              <h2 id="ai-workspace-title" className="text-xl font-semibold tracking-tight">{copy.title}</h2>
              <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{copy.subtitle}</p>
            </div>
          </div>
          <Badge variant={enabled ? 'default' : 'secondary'} className="w-fit gap-1.5 px-3 py-1.5">
            {enabled ? <CheckCircle2 aria-hidden="true" className="size-3.5" /> : <Target aria-hidden="true" className="size-3.5" />}
            {enabled ? copy.enabled : copy.disabled}
          </Badge>
        </header>
      )}

      <div hidden={mode !== 'CLIENT' || (tool !== 'all' && tool !== 'job-draft')}>
        <AiJobDraftTool enabled={enabled} locale={locale} />
      </div>
      {candidateTools}
    </section>
  );
}
