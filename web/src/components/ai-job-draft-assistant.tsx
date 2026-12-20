'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AlertCircle, LoaderCircle, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { clientApi } from '@/lib/client-api';

type JobDraft = { title: string; description: string; skills: string[] };
type ConsentState = { consented?: boolean } | null;

/** Soạn bản nháp tuyển dụng ngay trong biểu mẫu, chỉ gửi dữ liệu sau khi người dùng đã đồng ý xử lý AI. */
export function AiJobDraftAssistant({
  locale,
  currentTitle,
  currentRequirements,
  onApply,
}: {
  locale: string;
  currentTitle: string;
  currentRequirements: string;
  onApply: (draft: JobDraft) => void;
}) {
  const en = locale === 'en';
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState('');
  const [requirements, setRequirements] = useState('');
  const [draft, setDraft] = useState<JobDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const copy = en
    ? {
        trigger: 'Draft with AI',
        title: 'Draft this opportunity with AI',
        description: 'Describe the role and requirements. AI will prepare an editable title, description, and skill list for this form.',
        role: 'Position or project role',
        roleHint: 'e.g. Frontend Engineer',
        requirements: 'Requirements and responsibilities',
        requirementsHint: 'Describe the work, required experience, skills, and what the employer offers.',
        privacy: 'Your brief is sent to the AI provider only after you have enabled AI processing consent.',
        generate: 'Generate draft',
        generating: 'Preparing draft…',
        use: 'Use this draft',
        preview: 'Review the generated content',
        skills: 'Suggested skills',
        consentRequired: 'Enable AI processing consent before sending this brief.',
        settings: 'Open AI settings',
        validation: 'Enter a role of 2–120 characters and requirements of 20–4,000 characters.',
        failed: 'Could not generate a draft. Check the connection and try again.',
      }
    : {
        trigger: 'Soạn nháp bằng AI',
        title: 'Dùng AI soạn nháp tin tuyển dụng',
        description: 'Mô tả vị trí và yêu cầu. AI sẽ đề xuất tiêu đề, nội dung và kỹ năng để điền vào biểu mẫu này.',
        role: 'Vị trí tuyển dụng hoặc vai trò dự án',
        roleHint: 'Ví dụ: Kỹ sư Frontend',
        requirements: 'Yêu cầu và trách nhiệm',
        requirementsHint: 'Mô tả công việc, kinh nghiệm, kỹ năng cần có và quyền lợi nhà tuyển dụng cung cấp.',
        privacy: 'Thông tin mô tả chỉ được gửi tới nhà cung cấp AI sau khi bạn đã bật quyền xử lý dữ liệu AI.',
        generate: 'Tạo bản nháp',
        generating: 'Đang soạn nháp…',
        use: 'Dùng bản nháp này',
        preview: 'Kiểm tra nội dung AI đề xuất',
        skills: 'Kỹ năng gợi ý',
        consentRequired: 'Hãy bật quyền xử lý dữ liệu AI trước khi gửi nội dung này.',
        settings: 'Mở cài đặt AI',
        validation: 'Nhập vị trí từ 2–120 ký tự và yêu cầu từ 20–4.000 ký tự.',
        failed: 'Chưa tạo được bản nháp. Hãy kiểm tra kết nối rồi thử lại.',
      };

  function openAssistant() {
    setRole(currentTitle.trim());
    setRequirements(currentRequirements.trim());
    setDraft(null);
    setError('');
    setOpen(true);
  }

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedRole = role.trim();
    const trimmedRequirements = requirements.trim();
    if (
      trimmedRole.length < 2 ||
      trimmedRole.length > 120 ||
      trimmedRequirements.length < 20 ||
      trimmedRequirements.length > 4000
    ) {
      setError(copy.validation);
      return;
    }

    setBusy(true);
    setError('');
    setDraft(null);
    try {
      const consent = await clientApi<ConsentState>('/ai/consent');
      if (!consent?.consented) {
        setError(copy.consentRequired);
        return;
      }
      const result = await clientApi<JobDraft>('/ai/job-drafts', {
        method: 'POST',
        body: JSON.stringify({
          role: trimmedRole,
          requirements: trimmedRequirements,
          locale: en ? 'en' : 'vi',
        }),
      });
      setDraft({
        title: result.title.trim(),
        description: result.description.trim(),
        skills: Array.isArray(result.skills) ? result.skills : [],
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" onClick={openAssistant}>
          <Sparkles aria-hidden="true" className="size-4" />
          {copy.trigger}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles aria-hidden="true" className="size-5 text-primary" />
            {copy.title}
          </DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={(event) => void generate(event)}>
          <div className="space-y-2">
            <Label htmlFor="ai-job-draft-role">{copy.role}</Label>
            <Input
              id="ai-job-draft-role"
              value={role}
              onChange={(event) => setRole(event.target.value)}
              minLength={2}
              maxLength={120}
              required
              placeholder={copy.roleHint}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ai-job-draft-requirements">{copy.requirements}</Label>
            <Textarea
              id="ai-job-draft-requirements"
              value={requirements}
              onChange={(event) => setRequirements(event.target.value)}
              minLength={20}
              maxLength={4000}
              rows={6}
              required
              placeholder={copy.requirementsHint}
            />
            <p className="text-xs leading-5 text-muted-foreground">{copy.privacy}</p>
          </div>

          {error && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
              <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
              <span>{error}</span>
              {error === copy.consentRequired && (
                <Button asChild type="button" size="sm" variant="link" className="h-auto px-1 text-destructive">
                  <Link href={`/${locale}/dashboard?tab=ai`}>{copy.settings}</Link>
                </Button>
              )}
            </div>
          )}

          {draft && (
            <section className="space-y-3 rounded-xl border bg-muted/20 p-4" aria-live="polite">
              <h3 className="font-semibold">{copy.preview}</h3>
              <p className="font-medium">{draft.title}</p>
              <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{draft.description}</p>
              {!!draft.skills.length && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">{copy.skills}</span>
                  {draft.skills.map((skill) => <Badge key={skill} variant="outline">{skill}</Badge>)}
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                {en ? 'AI output can contain errors. Review and edit before publishing.' : 'Nội dung AI có thể chưa chính xác. Hãy kiểm tra và chỉnh sửa trước khi đăng.'}
              </p>
            </section>
          )}

          <DialogFooter>
            {draft ? (
              <Button
                type="button"
                onClick={() => {
                  onApply(draft);
                  setOpen(false);
                }}
              >
                {copy.use}
              </Button>
            ) : (
              <Button type="submit" disabled={busy}>
                {busy ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Sparkles aria-hidden="true" className="size-4" />}
                {busy ? copy.generating : copy.generate}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
