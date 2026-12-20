'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { LoaderCircle } from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { Button } from '@/components/ui/button';

export function AuthCompletion({ nextPath }: { nextPath?: string }) {
  const t = useTranslations('auth');
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const destination = isSafePath(nextPath) ? nextPath : '/dashboard';

  useEffect(() => {
    let active = true;

    fetch('/api/auth/exchange', { method: 'POST', cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('The API session could not be created.');
        if (active) {
          router.replace(destination);
          router.refresh();
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [attempt, destination, router]);

  return (
    <main className="grid min-h-[65vh] place-items-center px-5 py-14">
      <section className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mb-8 flex justify-center"><BrandLogo /></div>
        {failed ? (
          <>
            <h1 className="text-xl font-semibold text-foreground">{t('completeErrorTitle')}</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{t('completeErrorDescription')}</p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Button onClick={() => { setFailed(false); setAttempt((value) => value + 1); }}>{t('tryAgain')}</Button>
              <Button variant="outline" onClick={() => router.push('/')}>{t('backHome')}</Button>
            </div>
          </>
        ) : (
          <>
            <LoaderCircle className="mx-auto size-7 animate-spin text-primary" aria-hidden="true" />
            <h1 className="mt-4 text-xl font-semibold text-foreground">{t('completeTitle')}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{t('completeDescription')}</p>
          </>
        )}
      </section>
    </main>
  );
}

function isSafePath(path: string | undefined): path is string {
  if (
    !path ||
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.includes('\\') ||
    /[\u0000-\u001f]/.test(path) ||
    /%(?:2f|5c)/i.test(path)
  ) return false;

  try {
    return new URL(path, 'https://timvieclam.invalid').origin === 'https://timvieclam.invalid';
  } catch {
    return false;
  }
}
