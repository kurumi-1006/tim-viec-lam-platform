import { AiChatWorkspace } from '@/components/ai-chat-workspace';
import { AiInsights } from '@/components/ai-insights';
import { AiWorkspace } from '@/components/ai-workspace';
import type { AiCenterCopy, AiResume, AiTool, AiToolId } from '@/components/ai-center-copy';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { LockKeyhole, LoaderCircle, Sparkles } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

/** Chỉ hiển thị công cụ đang chọn và giữ tiến độ của những công cụ đã mở. */
export function AiToolPanel({
  tool,
  tools,
  visitedTools,
  mode,
  locale,
  resumes,
  onResumeChanged,
}: {
  tool: AiTool;
  tools: AiTool[];
  visitedTools: AiToolId[];
  mode: 'FREELANCER' | 'CLIENT';
  locale: string;
  resumes: AiResume[];
  onResumeChanged: () => void;
}) {
  const mountedTools = tools.filter(
    (item) => item.id === tool.id || visitedTools.includes(item.id),
  );

  return (
    <Card className="overflow-hidden rounded-2xl border-primary/15 shadow-sm">
      <CardContent className="p-0">
        {mountedTools.map((mountedTool) => (
          <div key={mountedTool.id} hidden={mountedTool.id !== tool.id}>
            {mountedTool.id === 'assistant' ? (
              <AiChatWorkspace
                enabled
                mode={mode}
                locale={locale}
                className="h-[min(72svh,48rem)] min-h-[30rem] rounded-none border-0 shadow-none"
              />
            ) : mountedTool.id === 'growth' ? (
              <div className="p-4 sm:p-6">
                <AiInsights enabled />
              </div>
            ) : (
              <div className="p-4 sm:p-6">
                <AiWorkspace
                  enabled
                  mode={mode}
                  locale={locale}
                  resumes={resumes}
                  onResumeChanged={onResumeChanged}
                  tool={mountedTool.workspaceTool ?? 'all'}
                  showHeader={false}
                />
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function AiToolLockedState({
  copy,
  busy,
  onEnable,
}: {
  copy: AiCenterCopy;
  busy: boolean;
  onEnable: () => void;
}) {
  return (
    <Card className="rounded-2xl border-dashed bg-muted/15 shadow-none">
      <CardContent className="mx-auto flex max-w-xl flex-col items-center px-6 py-12 text-center">
        <span className="grid size-14 place-items-center rounded-2xl border bg-card text-primary shadow-sm">
          <LockKeyhole aria-hidden="true" className="size-6" />
        </span>
        <h3 className="mt-4 text-lg font-semibold tracking-tight">{copy.lockedTitle}</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.lockedDescription}</p>
        <Button className="mt-5" type="button" disabled={busy} onClick={onEnable}>
          {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          {copy.enable}
        </Button>
      </CardContent>
    </Card>
  );
}

export function AiToolPendingState() {
  return (
    <Card className="rounded-2xl shadow-none" aria-busy="true">
      <CardContent className="space-y-4 p-6">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-4 max-w-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </CardContent>
    </Card>
  );
}
