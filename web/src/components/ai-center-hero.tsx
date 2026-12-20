import { ArrowRight, CheckCircle2, LockKeyhole, Sparkles } from 'lucide-react';
import type { ElementType } from 'react';
import { Button } from '@/components/ui/button';
import type { AiCenterCopy } from '@/components/ai-center-copy';

/** Hero giới thiệu trợ lý và hai nguyên tắc vận hành rõ ràng cho người dùng. */
export function AiCenterHero({
  copy,
  onStartChat,
}: {
  copy: AiCenterCopy;
  onStartChat: () => void;
}) {
  return (
    <header className="rounded border border-border bg-muted text-foreground shadow-sm">
      <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(17rem,.8fr)] lg:items-center lg:p-10">
        <div className="space-y-5">
          <div className="inline-flex items-center gap-2 rounded border border-border bg-card px-3 py-1.5 text-[11px] font-semibold tracking-[0.14em] text-primary">
            <Sparkles aria-hidden="true" className="size-3.5" />
            {copy.eyebrow}
          </div>
          <div className="max-w-2xl space-y-3">
            <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              {copy.title}
            </h1>
            <p className="max-w-xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
              {copy.intro}
            </p>
          </div>
          <Button
            type="button"
            variant="default"
            className="group px-5"
            onClick={onStartChat}
          >
            {copy.talk}
            <ArrowRight
              aria-hidden="true"
              className="transition-transform group-hover:translate-x-0.5"
            />
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <TrustPoint
            icon={LockKeyhole}
            title={copy.trust}
            description={copy.trustText}
            tone="blue"
          />
          <TrustPoint
            icon={CheckCircle2}
            title={copy.review}
            description={copy.reviewText}
            tone="gray"
          />
        </div>
      </div>
    </header>
  );
}

function TrustPoint({
  icon: Icon,
  title,
  description,
  tone,
}: {
  icon: ElementType;
  title: string;
  description: string;
  tone: 'blue' | 'gray';
}) {
  const iconClass =
    tone === 'blue'
      ? 'bg-accent text-primary'
      : 'bg-secondary text-muted-foreground';

  return (
    <div className="flex items-start gap-3 rounded border border-border bg-card p-4">
      <span className={'grid size-9 shrink-0 place-items-center rounded ' + iconClass}>
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <span className="space-y-1">
        <strong className="block text-sm font-semibold">{title}</strong>
        <span className="block text-xs leading-5 text-muted-foreground">{description}</span>
      </span>
    </div>
  );
}
