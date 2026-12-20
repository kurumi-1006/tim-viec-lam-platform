import { useState } from 'react';
import {
  CheckCircle2,
  LockKeyhole,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import type { AiCenterCopy, AiConsentState } from '@/components/ai-center-copy';

/** Cài đặt quyền AI tách riêng, gồm tạm dừng và xóa dữ liệu với xác nhận rõ ràng. */
export function AiPrivacySettings({
  copy,
  consent,
  loading,
  busy,
  deleting,
  error,
  locale,
  onRefresh,
  onConsentChange,
  onDelete,
}: {
  copy: AiCenterCopy;
  consent: AiConsentState | null;
  loading: boolean;
  busy: boolean;
  deleting: boolean;
  error: string;
  locale: string;
  onRefresh: () => void;
  onConsentChange: (consented: boolean) => void;
  onDelete: () => Promise<boolean>;
}) {
  const en = locale === 'en';
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  if (loading) {
    return (
      <Card className="rounded-2xl shadow-none">
        <CardHeader className="space-y-3">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-4 max-w-2xl" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-5 w-64" />
          <Skeleton className="h-9 w-40" />
        </CardContent>
      </Card>
    );
  }

  if (!consent) {
    return (
      <Card className="rounded-2xl border-destructive/30 shadow-none">
        <CardContent className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
              <ShieldCheck aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="font-semibold">{copy.loadFailed}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {error || copy.privacyText}
              </p>
            </div>
          </div>
          <Button type="button" variant="outline" onClick={onRefresh}>
            <RefreshCw className="size-4" />
            {copy.retry}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="overflow-hidden rounded-2xl shadow-none">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck aria-hidden="true" className="size-5" />
            </span>
            <div className="space-y-1.5">
              <CardTitle className="text-base">{copy.privacy}</CardTitle>
              <CardDescription className="max-w-3xl leading-5">
                {copy.privacyText}
              </CardDescription>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={consent.consented ? 'default' : 'secondary'}
              className="w-fit shrink-0 gap-1.5"
            >
              {consent.consented ? (
                <CheckCircle2 className="size-3.5" />
              ) : (
                <LockKeyhole className="size-3.5" />
              )}
              {consent.consented ? copy.allowed : copy.paused}
            </Badge>
            <Button type="button" variant="ghost" size="sm" onClick={onRefresh}>
              <RefreshCw className="size-4" />
              {copy.retry}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 border-t bg-muted/[0.16] pt-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <LockKeyhole aria-hidden="true" className="size-3.5" />
                {copy.policy} {consent.requiredVersion}
              </span>
              {consent.consentedAt && (
                <span>
                  {en ? 'Allowed on' : 'Đồng ý lúc'}{' '}
                  {new Date(consent.consentedAt).toLocaleDateString(en ? 'en-US' : 'vi-VN')}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant={consent.consented ? 'outline' : 'default'}
                disabled={busy || deleting}
                onClick={() => onConsentChange(!consent.consented)}
              >
                {busy ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : consent.consented ? (
                  <LockKeyhole className="size-4" />
                ) : (
                  <CheckCircle2 className="size-4" />
                )}
                {consent.consented ? copy.withdraw : copy.enable}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={busy || deleting}
                onClick={() => setDeleteDialogOpen(true)}
              >
                <Trash2 className="size-4" />
                {copy.removeData}
              </Button>
            </div>
          </div>
          <p className="m-0 max-w-4xl text-xs leading-5 text-muted-foreground">
            {consent.consented ? copy.withdrawText : copy.removeDataText}
          </p>
        </CardContent>
      </Card>

      <Dialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          if (!deleting) setDeleteDialogOpen(open);
        }}
      >
        <DialogContent className="rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 aria-hidden="true" className="size-5" />
              {copy.deleteTitle}
            </DialogTitle>
            <DialogDescription className="leading-6">
              {copy.deleteDescription}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteDialogOpen(false)}
            >
              {copy.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={() => {
                void onDelete().then((deleted) => {
                  if (deleted) setDeleteDialogOpen(false);
                });
              }}
            >
              {deleting ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Trash2 className="size-4" />
              )}
              {copy.confirmDelete}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
