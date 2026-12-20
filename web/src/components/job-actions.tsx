'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Bookmark, Flag, Send } from 'lucide-react';
import { useAuthDialog } from '@/components/auth-dialog-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { VIETNAM_PROVINCES } from '@/lib/vietnam-provinces';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ApiError, clientApi } from '@/lib/client-api';
import { ToastFeedback, type ToastType } from '@/components/toast-provider';

export function JobActions({
  jobId,
  employment,
  currency,
  mode = 'form',
}: {
  jobId: string;
  employment: boolean;
  currency: string;
  mode?: 'toolbar' | 'form';
}) {
  const t = useTranslations('jobs');
  const { openAuth } = useAuthDialog();
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<ToastType>('info');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<boolean | null>(null);
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    if (mode !== 'toolbar') return;

    let mounted = true;
    void clientApi<{ saved: boolean }>(`/jobs/${jobId}/save`)
      .then((result) => {
        if (mounted) setSaved(result.saved);
      })
      .catch((cause) => {
        if (!mounted) return;
        setSaved(false);
        if (cause instanceof ApiError && cause.status === 401) return;
        setMessageType('error');
        setMessage(cause instanceof Error ? cause.message : t('saveError'));
      });

    return () => {
      mounted = false;
    };
  }, [jobId, mode, t]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const rawCoverLetter = String(form.get('coverLetter') ?? '');
    const coverLetter = rawCoverLetter.trim();
    const desiredLocation = String(form.get('desiredLocation') ?? '').trim();
    if (employment && desiredLocation.length < 2) {
      setMessageType('error');
      setMessage(t('locationHint'));
      return;
    }
    if (coverLetter.length < (employment ? 10 : 30)) {
      setMessageType('error');
      setMessage(
        t(
          employment
            ? 'applicationCoverLetterTooShort'
            : 'proposalCoverLetterTooShort',
        ),
      );
      return;
    }
    setBusy(true);
    try {
      await clientApi(`/jobs/${jobId}/${employment ? 'applications' : 'proposals'}`, {
        method: 'POST',
        body: JSON.stringify(
          employment
            ? { coverLetter, desiredLocation }
            : {
                coverLetter,
                bidAmount: Number(form.get('bidAmount')),
              },
        ),
      });
      setMessageType('success');
      setMessage(employment ? t('applicationSuccess') : t('proposalSuccess'));
      formElement.reset();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) openAuth();
      setMessageType('error');
      setMessage(
        cause instanceof ApiError && cause.status === 401
          ? t('loginFirst')
          : cause instanceof Error
            ? cause.message
            : t('submitError'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    setMessage('');
    try {
      await clientApi(`/jobs/${jobId}/save`, { method: saved ? 'DELETE' : 'POST' });
      setSaved(!saved);
      setMessageType('success');
      setMessage(saved ? t('unsaveSuccess') : t('saveSuccess'));
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) openAuth();
      setMessageType('error');
      setMessage(
        cause instanceof ApiError && cause.status === 401
          ? t('loginFirst')
          : cause instanceof Error
            ? cause.message
            : t('saveError'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const reason = String(form.get('reason') ?? '').trim();
    if (reason.length < 3) {
      setMessageType('error');
      setMessage(t('reportReasonTooShort'));
      return;
    }
    setBusy(true);
    try {
      await clientApi('/reports', {
        method: 'POST',
        body: JSON.stringify({
          targetType: 'JOB',
          targetId: jobId,
          reason,
          details: String(form.get('details') ?? ''),
        }),
      });
      setMessageType('success');
      setMessage(t('reportSuccess'));
      setReporting(false);
      formElement.reset();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) openAuth();
      setMessageType('error');
      setMessage(
        cause instanceof ApiError && cause.status === 401
          ? t('loginFirst')
          : cause instanceof Error
            ? cause.message
            : t('reportError'),
      );
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'toolbar') {
    return (
      <>
        {message && <ToastFeedback message={message} type={messageType} />}
        <Button
          type="button"
          variant={saved ? 'soft' : 'outline'}
          size="icon"
          onClick={save}
          disabled={busy || saved === null}
          aria-label={saved ? t('saved') : t('save')}
          aria-pressed={saved === true}
          title={saved ? t('saved') : t('save')}
        >
          <Bookmark aria-hidden="true" className="size-4" fill={saved ? 'currentColor' : 'none'} />
        </Button>
      </>
    );
  }

  return (
    <>
    {message && <ToastFeedback message={message} type={messageType} />}
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" size="lg" className="flex-1 sm:flex-none">
          {employment ? t('apply') : t('proposal')}
          <Send aria-hidden="true" className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader className="pr-8">
          <DialogTitle>{employment ? t('apply') : t('proposal')}</DialogTitle>
          <DialogDescription>
            {employment ? t('applicationIntro') : t('proposalIntro')}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setReporting((value) => !value)}
              aria-expanded={reporting}
              aria-controls="job-report-form"
            >
              <Flag aria-hidden="true" className="size-4" />
              {reporting ? t('closeReport') : t('report')}
            </Button>
          </div>

          {reporting && (
            <form id="job-report-form" onSubmit={report} className="space-y-4 border-t border-border pt-4">
              <label className="block space-y-2 text-sm font-medium text-foreground">
                {t('reportReason')}
                <Input name="reason" required minLength={3} maxLength={160} />
              </label>
              <label className="block space-y-2 text-sm font-medium text-foreground">
                {t('reportDetails')}
                <Textarea name="details" rows={3} maxLength={3000} className="min-h-24" />
              </label>
              <Button type="submit" variant="outline" disabled={busy}>
                <Flag aria-hidden="true" className="size-4" />
                {busy ? t('sending') : t('submitReport')}
              </Button>
            </form>
          )}

          <form onSubmit={submit} className="space-y-4 border-t border-border pt-5">
            {employment && (
              <div className="space-y-2">
                <label className="block text-sm font-medium text-foreground" htmlFor="desired-work-location">
                  {t('location')}
                </label>
                <Select name="desiredLocation" required>
                  <SelectTrigger id="desired-work-location" className="h-11 w-full">
                    <SelectValue placeholder={t('locationHint')} />
                  </SelectTrigger>
                  <SelectContent>
                    {VIETNAM_PROVINCES.map((province) => (
                      <SelectItem key={province} value={province}>
                        {province}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <label className="block space-y-2 text-sm font-medium text-foreground" htmlFor="cover-letter">
              {t('coverLetter')}
              <Textarea
                id="cover-letter"
                name="coverLetter"
                required
                minLength={employment ? 10 : 30}
                maxLength={5000}
                placeholder={t(employment ? 'applicationCoverLetterHint' : 'proposalCoverLetterHint')}
              />
            </label>
            {!employment && (
              <label className="block space-y-2 text-sm font-medium text-foreground" htmlFor="bid-amount">
                {t('bidAmount', { currency })}
                <Input
                  id="bid-amount"
                  name="bidAmount"
                  type="number"
                  min="1"
                  max="1000000"
                  step="0.01"
                  required
                />
              </label>
            )}
            <Button type="submit" disabled={busy} className="w-full">
              <Send aria-hidden="true" className="size-4" />
              {busy ? t('sending') : employment ? t('apply') : t('proposal')}
            </Button>
          </form>

        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}
