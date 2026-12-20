'use client';

import { useCallback, useEffect, useState } from 'react';
import { ToastFeedback } from '@/components/toast-provider';
import { clientApi } from '@/lib/client-api';
import {
  getAiCenterCopy,
  getAiTools,
  type AiConsentState,
  type AiResume,
  type AiToolId,
} from '@/components/ai-center-copy';
import { AiCenterHero } from '@/components/ai-center-hero';
import { AiPrivacySettings } from '@/components/ai-privacy-settings';
import { AiToolNavigation } from '@/components/ai-tool-navigation';
import {
  AiToolLockedState,
  AiToolPanel,
  AiToolPendingState,
} from '@/components/ai-tool-panel';

/** Điều phối trạng thái quyền riêng tư và mở từng công cụ AI độc lập. */
export function AiCenterWorkspace({
  locale,
  mode,
  resumes,
  onResumeChanged,
}: {
  locale: string;
  mode: 'FREELANCER' | 'CLIENT';
  resumes: AiResume[];
  onResumeChanged: () => void;
}) {
  const en = locale === 'en';
  const copy = getAiCenterCopy(en, mode);
  const tools = getAiTools(copy, mode);
  const [consent, setConsent] = useState<AiConsentState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activeTool, setActiveTool] = useState<AiToolId>('assistant');
  const [visitedTools, setVisitedTools] = useState<AiToolId[]>(['assistant']);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const selectedTool = tools.find((tool) => tool.id === activeTool) ?? tools[0];

  const refreshConsent = useCallback(async () => {
    setError('');
    try {
      setConsent(await clientApi<AiConsentState>('/ai/consent'));
    } catch (cause) {
      setConsent(null);
      setError(
        cause instanceof Error ? cause.message : copy.loadFailed,
      );
    } finally {
      setLoading(false);
    }
  }, [copy.loadFailed, setConsent, setError, setLoading]);

  function selectTool(toolId: AiToolId) {
    setActiveTool(toolId);
    setVisitedTools((visited) =>
      visited.includes(toolId) ? visited : [...visited, toolId],
    );
  }

  useEffect(() => {
    queueMicrotask(() => void refreshConsent());
  }, [refreshConsent]);

  async function updateConsent(nextConsent: boolean) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await clientApi<Partial<AiConsentState>>('/ai/consent', {
        method: 'POST',
        body: JSON.stringify({ consent: nextConsent }),
      });
      setConsent((current) => ({
        consented: updated.consented ?? nextConsent,
        requiredVersion: updated.requiredVersion ?? current?.requiredVersion ?? '',
        version:
          updated.version ??
          (nextConsent ? current?.requiredVersion ?? null : null),
        consentedAt:
          updated.consentedAt ??
          (nextConsent ? new Date().toISOString() : null),
        revokedAt: nextConsent ? null : new Date().toISOString(),
      }));
      setNotice(nextConsent ? copy.enabledNotice : copy.pausedNotice);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : copy.loadFailed,
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteAiData(): Promise<boolean> {
    setDeleting(true);
    setError('');
    setNotice('');
    try {
      await clientApi('/ai/data', { method: 'DELETE' });
      setConsent((current) => ({
        consented: false,
        requiredVersion: current?.requiredVersion ?? '',
        version: null,
        consentedAt: null,
        revokedAt: new Date().toISOString(),
      }));
      setActiveTool('assistant');
      setVisitedTools(['assistant']);
      onResumeChanged();
      setNotice(copy.deleted);
      return true;
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : copy.deleteFailed,
      );
      return false;
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="space-y-6" aria-labelledby="ai-center-title">
      {error && consent && <ToastFeedback message={error} type="error" />}
      {notice && <ToastFeedback message={notice} type="success" />}

      <AiCenterHero copy={copy} onStartChat={() => selectTool('assistant')} />

      <AiToolNavigation
        copy={copy}
        tools={tools}
        activeToolId={selectedTool.id}
        consented={Boolean(consent?.consented)}
        onSelect={selectTool}
      />

      <AiPrivacySettings
        copy={copy}
        consent={consent}
        loading={loading}
        busy={busy}
        deleting={deleting}
        error={error}
        locale={locale}
        onRefresh={() => {
          setLoading(true);
          void refreshConsent();
        }}
        onConsentChange={(value) => void updateConsent(value)}
        onDelete={deleteAiData}
      />

      {loading ? (
        <AiToolPendingState />
      ) : consent?.consented ? (
        <AiToolPanel
          tool={selectedTool}
          tools={tools}
          visitedTools={visitedTools}
          mode={mode}
          locale={locale}
          resumes={resumes}
          onResumeChanged={onResumeChanged}
        />
      ) : consent ? (
        <AiToolLockedState
          copy={copy}
          busy={busy}
          onEnable={() => void updateConsent(true)}
        />
      ) : null}
    </section>
  );
}
