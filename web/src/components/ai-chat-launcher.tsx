'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { type ReactNode, useEffect, useState } from 'react';
import { Bot, LoaderCircle, LockKeyhole, MessageCircle, Sparkles, X } from 'lucide-react';
import { useAuthDialog } from '@/components/auth-dialog-provider';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet';
import { authClient } from '@/lib/auth-client';
import { clientApi } from '@/lib/client-api';

const AiChatWorkspace = dynamic(
  () =>
    import('@/components/ai-chat-workspace').then(
      (module) => module.AiChatWorkspace,
    ),
  { loading: () => <div className="h-full animate-pulse bg-muted/40" /> },
);

type ChatMode = 'FREELANCER' | 'CLIENT';
type ChatProfile = {
  activeMode?: ChatMode;
};
type ConsentState = {
  consented?: boolean;
  consentedAt?: string | null;
  revokedAt?: string | null;
} | null;
type ChatSessionState = {
  sessionKey: string;
  mode: ChatMode;
  consented: boolean;
  error: string;
};

export function AiChatLauncher({ locale }: { locale: string }) {
  const { data: session, isPending } = authClient.useSession();
  const { openAuth } = useAuthDialog();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const userId = session?.user?.id;
  const sessionKey = session?.session?.id ?? userId;
  const [chatSession, setChatSession] = useState<ChatSessionState | null>(null);
  const currentChatSession =
    sessionKey && chatSession?.sessionKey === sessionKey ? chatSession : null;
  const mode = currentChatSession?.mode ?? 'FREELANCER';
  const consented = currentChatSession?.consented ?? false;
  const error = currentChatSession?.error ?? '';
  const isLoading =
    loading || (open && Boolean(sessionKey) && !currentChatSession);
  const en = locale === 'en';
  const compactPanel =
    !session?.user || isLoading || Boolean(error) || !consented;

  useEffect(() => {
    if (!sessionKey || !open) return;

    let cancelled = false;
    Promise.all([
      clientApi<ChatProfile>('/profiles/me'),
      clientApi<ConsentState>('/ai/consent'),
    ])
      .then(([profile, consent]) => {
        if (cancelled) return;
        setChatSession({
          sessionKey,
          mode: profile.activeMode === 'CLIENT' ? 'CLIENT' : 'FREELANCER',
          consented: Boolean(consent?.consented),
          error: '',
        });
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setChatSession({
            sessionKey,
            mode: 'FREELANCER',
            consented: false,
            error:
            cause instanceof Error
              ? cause.message
              : en
                ? 'Could not load the assistant.'
                : 'Không thể tải trợ lý.',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionKey, open, en]);

  useEffect(() => {
    const updateMode = (event: Event) => {
      const nextMode = (event as CustomEvent<unknown>).detail;
      if (nextMode === 'CLIENT' || nextMode === 'FREELANCER') {
        setChatSession((current) =>
          current && current.sessionKey === sessionKey
            ? { ...current, mode: nextMode }
            : current,
        );
      }
    };
    window.addEventListener('timvieclam:active-mode', updateMode);
    return () => window.removeEventListener('timvieclam:active-mode', updateMode);
  }, [sessionKey]);

  if (isPending) return null;

  const strings = en
    ? {
        open: 'Ask Tìm Việc Làm',
        title: 'Tìm Việc Làm AI assistant',
        description: 'Career and hiring assistant',
        loginTitle: 'Sign in to get started',
        loginDescription: 'Ask about job opportunities, profiles, and hiring.',
        login: 'Log in',
        consentTitle: 'Allow the assistant to use your data',
        consentDescription:
          'Review the AI data settings before starting a conversation.',
        settings: 'Open AI settings',
        loading: 'Loading your assistant…',
        errorTitle: 'Could not open the assistant',
        online: 'Ready to help',
        close: 'Close assistant',
      }
    : {
        open: 'Hỏi Tìm Việc Làm',
        title: 'Trợ lý AI Tìm Việc Làm',
        description: 'Trợ lý nghề nghiệp và tuyển dụng',
        loginTitle: 'Đăng nhập để bắt đầu',
        loginDescription: 'Trao đổi về cơ hội việc làm, hồ sơ và tuyển dụng.',
        login: 'Đăng nhập',
        consentTitle: 'Cho phép trợ lý sử dụng dữ liệu',
        consentDescription:
          'Xem cài đặt xử lý dữ liệu trước khi bắt đầu trò chuyện.',
        settings: 'Mở cài đặt AI',
        loading: 'Đang tải trợ lý…',
        errorTitle: 'Chưa mở được trợ lý',
        online: 'Sẵn sàng hỗ trợ',
        close: 'Đóng trợ lý',
      };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <Button
        aria-label={strings.open}
        className="fixed bottom-5 right-5 z-40 size-12 rounded-full shadow-md transition-transform hover:-translate-y-0.5"
        onClick={() => {
          if (sessionKey) setLoading(true);
          setOpen(true);
        }}
        type="button"
      >
        <MessageCircle aria-hidden="true" className="size-5" />
      </Button>
      <SheetContent
        className={`inset-auto left-2 right-2 top-2 bottom-16 h-auto w-auto max-w-none gap-0 overflow-hidden rounded-2xl border border-border/80 bg-card p-0 shadow-xl sm:left-auto sm:top-auto sm:bottom-24 sm:right-6 ${compactPanel ? 'sm:h-[min(18rem,calc(100dvh-7rem))]' : 'sm:h-[min(52rem,calc(100dvh-7rem))]'} sm:w-[min(56rem,calc(100vw-3rem))] sm:max-w-none`}
        overlay={false}
        showCloseButton={false}
        side="right"
      >
        <SheetTitle className="sr-only">{strings.title}</SheetTitle>
        <SheetDescription className="sr-only">
          {strings.description}
        </SheetDescription>
        {!session?.user ? (
          <AssistantGate
            assistantTitle={strings.title}
            closeLabel={strings.close}
            onlineLabel={strings.online}
            onClose={() => setOpen(false)}
            icon={<LockKeyhole aria-hidden="true" className="size-4" />}
            title={strings.loginTitle}
            description={strings.loginDescription}
            action={(
              <Button
                className="w-full sm:w-auto"
                onClick={() => {
                  setOpen(false);
                  openAuth();
                }}
                type="button"
              >
                {strings.login}
              </Button>
            )}
          />
        ) : isLoading ? (
          <AssistantGate
            assistantTitle={strings.title}
            closeLabel={strings.close}
            onlineLabel={strings.online}
            onClose={() => setOpen(false)}
            icon={<LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
            title={strings.loading}
            description={strings.description}
          />
        ) : error ? (
          <AssistantGate
            assistantTitle={strings.title}
            closeLabel={strings.close}
            onlineLabel={strings.online}
            onClose={() => setOpen(false)}
            icon={<Bot aria-hidden="true" className="size-4" />}
            title={strings.errorTitle}
            description={error}
            action={(
              <Button asChild className="w-full sm:w-auto" variant="outline">
                <Link href={`/${locale}/dashboard?tab=ai`}>{strings.settings}</Link>
              </Button>
            )}
            alert
          />
        ) : consented ? (
          <AiChatWorkspace
            className="h-full rounded-none border-0"
            compact
            enabled
            locale={locale}
            mode={mode}
            onClose={() => setOpen(false)}
          />
        ) : (
          <AssistantGate
            assistantTitle={strings.title}
            closeLabel={strings.close}
            onlineLabel={strings.online}
            onClose={() => setOpen(false)}
            icon={<Sparkles aria-hidden="true" className="size-4" />}
            title={strings.consentTitle}
            description={strings.consentDescription}
            action={(
              <Button asChild className="w-full sm:w-auto">
                <Link href={`/${locale}/dashboard?tab=ai`}>{strings.settings}</Link>
              </Button>
            )}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function AssistantGate({
  assistantTitle,
  closeLabel,
  onlineLabel,
  onClose,
  icon,
  title,
  description,
  action,
  alert = false,
}: {
  assistantTitle: string;
  closeLabel: string;
  onlineLabel: string;
  onClose: () => void;
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  alert?: boolean;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-3 bg-primary px-4 py-3 text-primary-foreground">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-foreground/10">
          <Sparkles aria-hidden="true" className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{assistantTitle}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-primary-foreground/75">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-primary-foreground" />
            {onlineLabel}
          </p>
        </div>
        <Button
          aria-label={closeLabel}
          className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
          onClick={onClose}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <X aria-hidden="true" />
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-2.5 bg-muted/40 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            {icon}
          </span>
          <h2 className="text-base font-semibold leading-snug tracking-tight">
            {title}
          </h2>
        </div>
        <p className="text-sm leading-5 text-muted-foreground" role={alert ? 'alert' : undefined}>
          {description}
        </p>
        {action && <div className="pt-1">{action}</div>}
      </div>
    </div>
  );
}
