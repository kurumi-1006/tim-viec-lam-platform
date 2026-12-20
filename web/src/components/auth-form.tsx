'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Check, Clock3, LoaderCircle, Mail, MailCheck, ShieldCheck, X } from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { Button } from '@/components/ui/button';
import { ToastFeedback } from '@/components/toast-provider';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  DialogClose,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { authClient } from '@/lib/auth-client';

type AuthAction = 'google' | 'send-otp' | 'verify-otp';

export function AuthForm({ nextPath }: { nextPath?: string }) {
  const t = useTranslations('auth');
  const [busy, setBusy] = useState<AuthAction | null>(null);
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);

  useEffect(() => {
    if (resendSeconds === 0) return;
    const timer = window.setTimeout(() => {
      setResendSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  async function continueWithGoogle() {
    setError('');
    setBusy('google');

    try {
      const callbackURL = getCompletionUrl(nextPath);
      const result = await authClient.signIn.social({
        provider: 'google',
        callbackURL,
      });

      if (result.error) {
        setError(t('providerUnavailable'));
        setBusy(null);
      }
    } catch {
      setError(t('providerUnavailable'));
      setBusy(null);
    }
  }

  async function requestOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await sendOtp();
  }

  async function sendOtp() {
    setError('');
    setNotice('');
    setBusy('send-otp');
    const normalizedEmail = email.trim().toLowerCase();

    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: normalizedEmail,
        type: 'sign-in',
      });
      if (result.error) throw new Error('OTP_SEND_FAILED');
      setEmail(normalizedEmail);
      setOtp('');
      setStep('otp');
      setResendSeconds(60);
      setNotice(t('otpSent'));
    } catch {
      setError(t('otpSendFailed'));
    } finally {
      setBusy(null);
    }
  }

  async function verifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy('verify-otp');

    try {
      const result = await authClient.signIn.emailOtp({
        email,
        otp: otp.trim(),
      });
      if (result.error) throw new Error('OTP_INVALID');
      window.location.assign(getCompletionUrl(nextPath));
    } catch {
      setError(t('otpInvalid'));
      setBusy(null);
    }
  }

  function changeEmail() {
    setStep('email');
    setOtp('');
    setError('');
    setNotice('');
  }

  return (
    <div className="relative px-6 pb-7 pt-10 text-foreground sm:px-10 sm:pb-9">
      <DialogClose asChild>
        <Button
          className="absolute right-3 top-3"
          variant="ghost"
          size="icon"
          aria-label={t('close')}
        >
          <X aria-hidden="true" className="size-5" />
        </Button>
      </DialogClose>

      <div className="mb-7 flex justify-center">
        <BrandLogo markClassName="size-9" wordmarkClassName="text-xl" />
      </div>

      <div className="text-center">
        <DialogTitle className="text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">
          {step === 'otp' ? t('otpVerifyTitle') : t('loginTitle')}
        </DialogTitle>
        <DialogDescription
          id="auth-dialog-description"
          className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground"
        >
          {step === 'otp' ? t('otpVerifyDescription') : t('subtitle')}
        </DialogDescription>
      </div>

      <div className="mt-7 grid gap-5">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-12 w-full rounded-md border-input bg-background text-foreground hover:bg-accent"
          disabled={busy !== null}
          onClick={continueWithGoogle}
        >
          {busy === 'google' ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <GoogleMark />
          )}
          <span>{t('google')}</span>
        </Button>

        <div className="flex items-center gap-4 text-xs font-medium text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          <span>{t('orContinueWithEmail')}</span>
          <span className="h-px flex-1 bg-border" />
        </div>

        {step === 'email' ? (
          <form className="grid gap-3" onSubmit={requestOtp}>
            <Label htmlFor="auth-email">{t('emailLabel')}</Label>
            <Input
              id="auth-email"
              type="email"
              name="email"
              autoComplete="email"
              autoFocus
              required
              maxLength={254}
              placeholder={t('emailPlaceholder')}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={busy !== null}
            />
            <Button
              type="submit"
              size="lg"
              className="mt-1 h-12 w-full rounded-md"
              disabled={busy !== null}
            >
              {busy === 'send-otp' ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Mail aria-hidden="true" className="size-4" />
              )}
              <span>{t('sendOtp')}</span>
            </Button>
          </form>
        ) : (
          <form className="grid gap-4" onSubmit={verifyOtp}>
            <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/60 p-3.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent text-primary">
                <MailCheck aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">{t('otpSentTo')}</p>
                <p className="truncate text-sm font-medium text-foreground">{email}</p>
              </div>
              <button
                type="button"
                className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:opacity-55"
                onClick={changeEmail}
                disabled={busy !== null}
              >
                <ArrowLeft aria-hidden="true" className="size-3.5" />
                {t('changeEmail')}
              </button>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="auth-otp" className="text-sm">{t('otpLabel')}</Label>
              <Input
                id="auth-otp"
                type="text"
                name="one-time-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                aria-describedby="auth-otp-hint"
                required
                minLength={6}
                maxLength={6}
                pattern="[0-9]{6}"
                placeholder={t('otpPlaceholder')}
                value={otp}
                onChange={(event) =>
                  setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))
                }
                disabled={busy !== null}
                className="h-14 rounded-lg border-input bg-background text-center font-mono text-2xl font-semibold tracking-[0.55em] tabular-nums shadow-sm"
              />
            </div>
            <div id="auth-otp-hint" className="flex items-center gap-2 text-xs leading-5 text-muted-foreground">
              <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-primary" />
              <span>{t('otpExpiryHint')}</span>
            </div>
            <Button
              type="submit"
              size="lg"
              className="h-12 w-full rounded-md"
              disabled={busy !== null || otp.length !== 6}
            >
              {busy === 'verify-otp' && (
                <LoaderCircle className="size-4 animate-spin" />
              )}
              <span>{t('verifyOtp')}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full text-muted-foreground"
              onClick={() => void sendOtp()}
              disabled={busy !== null || resendSeconds > 0}
            >
              {busy === 'send-otp' && (
                <LoaderCircle className="size-4 animate-spin" />
              )}
              {busy !== 'send-otp' && resendSeconds > 0 && <Clock3 aria-hidden="true" className="size-4" />}
              {busy !== 'send-otp' && resendSeconds === 0 && <Check aria-hidden="true" className="size-4" />}
              <span>{resendSeconds > 0 ? t('resendCountdown', { seconds: resendSeconds }) : t('resendOtp')}</span>
            </Button>
          </form>
        )}
      </div>

      {notice && <ToastFeedback message={notice} type="success" />}
      {error && <ToastFeedback message={error} type="error" />}
    </div>
  );
}

function getCompletionUrl(nextPath?: string) {
  const currentPath = `${window.location.pathname}${window.location.search}`;
  const next = isSafePath(nextPath) ? nextPath : currentPath;
  return `/auth/complete?next=${encodeURIComponent(next)}`;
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
    return new URL(path, window.location.origin).origin === window.location.origin;
  } catch {
    return false;
  }
}

function GoogleMark() {
  return (
    <svg
      aria-hidden="true"
      className="size-[18px] shrink-0"
      viewBox="0 0 48 48"
    >
      <path
        className="fill-google-blue"
        d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v7.6h11a9.4 9.4 0 0 1-4.1 6.2v5h6.7c3.9-3.6 6-8.7 6-14.8Z"
      />
      <path
        className="fill-google-green"
        d="M24 44c5.5 0 10.2-1.8 13.6-4.8l-6.7-5c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.7v5.2A20.5 20.5 0 0 0 24 44Z"
      />
      <path
        className="fill-google-yellow"
        d="M12.6 27.8a12 12 0 0 1 0-7.6V15H5.7a20.5 20.5 0 0 0 0 18l6.9-5.2Z"
      />
      <path
        className="fill-google-red"
        d="M24 11.8c3 0 5.7 1 7.8 3.1l5.9-5.8A19.7 19.7 0 0 0 24 4 20.5 20.5 0 0 0 5.7 15l6.9 5.2c1.6-4.8 6.1-8.4 11.4-8.4Z"
      />
    </svg>
  );
}
