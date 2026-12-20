import { Check, LockKeyhole, MessageSquareText, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { AiCenterCopy, AiTool, AiToolId } from '@/components/ai-center-copy';

/** Bộ chọn công cụ có trạng thái rõ ràng, dùng được bằng bàn phím và màn hình nhỏ. */
export function AiToolNavigation({
  copy,
  tools,
  activeToolId,
  consented,
  onSelect,
}: {
  copy: AiCenterCopy;
  tools: AiTool[];
  activeToolId: AiToolId;
  consented: boolean;
  onSelect: (id: AiToolId) => void;
}) {
  const selectedTool = tools.find((tool) => tool.id === activeToolId) ?? tools[0];

  return (
    <section className="space-y-4" aria-labelledby="ai-tools-title">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="ai-tools-title" className="text-lg font-semibold tracking-tight">
            {copy.tools}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{copy.toolsIntro}</p>
        </div>
        <Badge variant={consented ? 'default' : 'secondary'} className="w-fit gap-1.5">
          {consented ? <Check className="size-3.5" /> : <LockKeyhole className="size-3.5" />}
          {consented ? copy.allowed : copy.paused}
        </Badge>
      </div>

      <nav aria-label={copy.tools} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tools.map((tool) => {
          const Icon = tool.icon;
          const selected = selectedTool.id === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(tool.id)}
              className={
                'group flex min-h-32 items-start gap-3 rounded-2xl border bg-card p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ' +
                (selected
                  ? 'border-primary/50 bg-primary/[0.045] shadow-sm ring-1 ring-primary/15'
                  : 'border-border hover:border-primary/30')
              }
            >
              <span
                className={
                  'grid size-10 shrink-0 place-items-center rounded-xl transition-colors ' +
                  (selected
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary')
                }
              >
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold tracking-tight">{tool.title}</span>
                <span className="mt-1.5 block text-xs leading-5 text-muted-foreground">
                  {tool.description}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
        <span className="grid size-7 place-items-center rounded-full bg-primary/10 text-primary">
          {selectedTool.id === 'assistant' ? (
            <MessageSquareText aria-hidden="true" className="size-3.5" />
          ) : (
            <Sparkles aria-hidden="true" className="size-3.5" />
          )}
        </span>
        <span className="font-medium text-foreground">{selectedTool.title}</span>
        <span aria-hidden="true">·</span>
        <span>{selectedTool.description}</span>
      </div>
    </section>
  );
}
