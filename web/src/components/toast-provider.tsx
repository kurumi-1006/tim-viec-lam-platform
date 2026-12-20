'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export type ToastType = 'success' | 'error' | 'info';

type ToastMessage = {
  id: number;
  type: ToastType;
  message: string;
};

let nextToastId = 0;
let activeToastListener: ((message: ToastMessage) => void) | null = null;
const queuedToasts: ToastMessage[] = [];

function publish(type: ToastType, message: string) {
  if (typeof window === 'undefined' || !message.trim()) return;
  const item = { id: ++nextToastId, type, message };
  if (activeToastListener) activeToastListener(item);
  else queuedToasts.push(item);
}

export const toast = {
  success: (message: string) => publish('success', message),
  error: (message: string) => publish('error', message),
  info: (message: string) => publish('info', message),
};

export function ToastFeedback({
  message,
  type,
}: {
  message: string;
  type: ToastType;
}) {
  const previousMessage = useRef<string | null>(null);

  useEffect(() => {
    if (!message) {
      previousMessage.current = null;
      return;
    }
    if (previousMessage.current === message) return;
    previousMessage.current = message;
    toast[type](message);
  }, [message, type]);

  return null;
}

export function ToastProvider({
  children,
  locale,
}: {
  children: React.ReactNode;
  locale: string;
}) {
  const [messages, setMessages] = useState<ToastMessage[]>([]);
  const timers = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) window.clearTimeout(timer);
    timers.current.delete(id);
    setMessages((current) => current.filter((message) => message.id !== id));
  }, []);

  useEffect(() => {
    const activeTimers = timers.current;
    const onToast = (message: ToastMessage) => {
      setMessages((current) => [...current.slice(-3), message]);
      const timer = window.setTimeout(
        () => dismiss(message.id),
        message.type === 'error' ? 7000 : 4500,
      );
      activeTimers.set(message.id, timer);
    };

    activeToastListener = onToast;
    queuedToasts.splice(0).forEach(onToast);
    return () => {
      if (activeToastListener === onToast) activeToastListener = null;
      for (const timer of activeTimers.values()) window.clearTimeout(timer);
      activeTimers.clear();
    };
  }, [dismiss]);

  return (
    <>
      {children}
      <div
        aria-label={locale === 'en' ? 'Notifications' : 'Thông báo'}
        className="pointer-events-none fixed inset-x-3 bottom-3 z-[100] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-4 sm:top-4 sm:bottom-auto sm:w-[min(24rem,calc(100vw-2rem))]"
        role="region"
      >
        {messages.map((message) => {
          const Icon = message.type === 'success'
            ? CheckCircle2
            : message.type === 'error'
              ? AlertCircle
              : Info;
          const iconClass = message.type === 'error'
            ? 'text-destructive'
            : message.type === 'success'
              ? 'text-primary'
              : 'text-muted-foreground';

          return (
            <div
              key={message.id}
              aria-atomic="true"
              className="pointer-events-auto flex w-full items-start gap-3 rounded-lg border border-border bg-card p-4 text-card-foreground shadow-lg"
              role={message.type === 'error' ? 'alert' : 'status'}
            >
              <Icon aria-hidden="true" className={`mt-0.5 size-5 shrink-0 ${iconClass}`} />
              <p className="min-w-0 flex-1 text-sm leading-5">{message.message}</p>
              <Button
                aria-label={locale === 'en' ? 'Dismiss notification' : 'Đóng thông báo'}
                className="-mr-2 -mt-2 size-8 shrink-0 text-muted-foreground"
                onClick={() => dismiss(message.id)}
                size="icon"
                variant="ghost"
              >
                <X aria-hidden="true" className="size-4" />
              </Button>
            </div>
          );
        })}
      </div>
    </>
  );
}
