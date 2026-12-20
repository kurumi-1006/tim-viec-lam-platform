'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  Copy,
  History,
  LoaderCircle,
  MessageSquarePlus,
  Pencil,
  RotateCcw,
  Send,
  Square,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  UserRound,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { clientApi } from '@/lib/client-api';
import { AiChatConversationItem } from '@/components/ai-chat-conversation-item';
import { AiChatMessageBody } from '@/components/ai-chat-message-body';
import { ConfirmActionDialog } from '@/components/confirm-action-dialog';

type ChatMode = 'FREELANCER' | 'CLIENT';
type Feedback = 'HELPFUL' | 'NOT_HELPFUL';
type RelatedJob = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  isRemote: boolean;
  skills: string[];
  compensation: string | null;
};
type ChatMessage = {
  id: string;
  sequence: number;
  role: 'USER' | 'ASSISTANT';
  body: string;
  feedback: Feedback | null;
  source: 'MODEL' | 'SYSTEM' | null;
  suggestions?: string[] | null;
  relatedJobs?: RelatedJob[] | null;
  createdAt: string;
};
export type ChatConversation = {
  id: string;
  mode: ChatMode;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: Pick<ChatMessage, 'body' | 'role' | 'createdAt'>[];
};
type ChatTurn = {
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normalizeConversations(value: unknown, fallbackTitle: string): ChatConversation[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const row = asRecord(entry);
    if (!row || typeof row.id !== 'string') return [];
    const messages = Array.isArray(row.messages)
      ? row.messages.flatMap((rawMessage) => {
          const message = asRecord(rawMessage);
          return message && typeof message.body === 'string'
            ? [{
                body: message.body,
                role: message.role === 'USER' ? 'USER' as const : 'ASSISTANT' as const,
                createdAt: typeof message.createdAt === 'string' ? message.createdAt : '',
              }]
            : [];
        })
      : [];
    return [{
      id: row.id,
      mode: row.mode === 'CLIENT' ? 'CLIENT' as const : 'FREELANCER' as const,
      title: typeof row.title === 'string' && row.title.trim() ? row.title : fallbackTitle,
      createdAt: typeof row.createdAt === 'string' ? row.createdAt : '',
      updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : '',
      messages,
    }];
  });
}

function normalizeMessages(value: unknown): ChatMessage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry, index) => {
    const row = asRecord(entry);
    if (!row || typeof row.body !== 'string') return [];
    const relatedJobs = Array.isArray(row.relatedJobs)
      ? row.relatedJobs.flatMap((rawJob) => {
          const job = asRecord(rawJob);
          if (!job || typeof job.id !== 'string' || typeof job.title !== 'string') return [];
          return [{
            id: job.id,
            title: job.title,
            company: typeof job.company === 'string' ? job.company : '',
            location: typeof job.location === 'string' ? job.location : null,
            isRemote: job.isRemote === true,
            skills: Array.isArray(job.skills) ? job.skills.filter((skill): skill is string => typeof skill === 'string') : [],
            compensation: typeof job.compensation === 'string' ? job.compensation : null,
          }];
        })
      : [];
    return [{
      id: typeof row.id === 'string' ? row.id : `message-${index}`,
      sequence: typeof row.sequence === 'number' ? row.sequence : index,
      role: row.role === 'USER' ? 'USER' as const : 'ASSISTANT' as const,
      body: row.body,
      feedback: row.feedback === 'HELPFUL' || row.feedback === 'NOT_HELPFUL' ? row.feedback : null,
      source: row.source === 'MODEL' || row.source === 'SYSTEM' ? row.source : null,
      suggestions: Array.isArray(row.suggestions) ? row.suggestions.filter((item): item is string => typeof item === 'string') : [],
      relatedJobs,
      createdAt: typeof row.createdAt === 'string' ? row.createdAt : new Date(0).toISOString(),
    }];
  });
}

const candidatePrompts = {
  vi: [
    'Tìm việc phù hợp với kỹ năng của tôi',
    'Tôi nên cải thiện hồ sơ thế nào?',
    'Giúp tôi chuẩn bị phỏng vấn',
  ],
  en: [
    'Find jobs that fit my skills',
    'How can I improve my profile?',
    'Help me prepare for an interview',
  ],
};
const employerPrompts = {
  vi: [
    'Tóm tắt các tin đang tuyển',
    'Cải thiện mô tả công việc',
    'Gợi ý cách xem hồ sơ ứng tuyển',
  ],
  en: [
    'Summarize my open jobs',
    'Improve a job description',
    'How should I review applications?',
  ],
};

export function AiChatWorkspace({
  enabled,
  mode,
  locale,
  className,
  onClose,
  compact = false,
}: {
  enabled: boolean;
  mode: ChatMode;
  locale: string;
  className?: string;
  onClose?: () => void;
  compact?: boolean;
}) {
  const en = locale === 'en';
  const strings = en
    ? {
        title: mode === 'CLIENT' ? 'Hiring assistant' : 'Career assistant',
        description:
          mode === 'CLIENT'
            ? 'Get help with your job posts and hiring pipeline. Applicant data stays private; answers use aggregate counts.'
            : 'Explore real open jobs and get practical guidance based on your profile.',
        newChat: 'New conversation',
        history: 'Your conversations',
        welcome:
          mode === 'CLIENT'
            ? 'Ask about your hiring activity, improve a job post, or get a review checklist.'
            : 'Ask about your next career step, profile, applications, or open jobs.',
        welcomeTitle:
          mode === 'CLIENT'
            ? 'How can I help with hiring?'
            : 'What would you like help with?',
        placeholder: 'Write a message…',
        send: 'Send',
        empty: 'No conversations yet. Start with a question below.',
        consent: 'Enable AI data consent to use the assistant.',
        system: 'Verified profile data',
        model: 'AI response',
        copy: 'Copy response',
        copied: 'Copied',
        edit: 'Edit question',
        retry: 'Try again',
        helpful: 'Helpful',
        notHelpful: 'Not helpful',
        delete: 'Delete conversation',
        deleteTitle: 'Delete this conversation?',
        cancel: 'Cancel',
        jobs: 'Current open jobs',
        viewJob: 'View job',
        remote: 'Remote',
        busy: 'Preparing a reply…',
        stop: 'Stop response',
        editHint: 'Editing this question removes the messages after it.',
        cancelEdit: 'Cancel edit',
        copyFailed: 'Could not copy the response.',
        deleteConfirm: 'Delete this conversation and its messages?',
        error: 'The assistant could not respond. Please try again.',
        close: 'Close assistant',
        statusOnline: 'Online',
        statusLoading: 'Loading your conversations',
        statusBusy: 'Preparing a reply',
        disclaimer: 'Please verify job details before applying.',
      }
    : {
        title: mode === 'CLIENT' ? 'Trợ lý tuyển dụng' : 'Trợ lý nghề nghiệp',
        description:
          mode === 'CLIENT'
            ? 'Hỗ trợ quản lý tin và quy trình tuyển dụng. Thông tin ứng viên vẫn riêng tư; trợ lý chỉ dùng số liệu tổng hợp.'
            : 'Tìm tin đang tuyển thật và nhận gợi ý thực tế dựa trên hồ sơ của bạn.',
        newChat: 'Cuộc trò chuyện mới',
        history: 'Cuộc trò chuyện',
        welcome:
          mode === 'CLIENT'
            ? 'Hỏi về tình hình tuyển dụng, cải thiện tin hoặc xin checklist xem hồ sơ.'
            : 'Hỏi về bước nghề nghiệp tiếp theo, hồ sơ, tình trạng ứng tuyển hoặc việc đang tuyển.',
        welcomeTitle:
          mode === 'CLIENT'
            ? 'Bạn cần hỗ trợ tuyển dụng?'
            : 'Bạn muốn bắt đầu từ đâu?',
        placeholder: 'Nhập nội dung…',
        send: 'Gửi',
        empty: 'Chưa có cuộc trò chuyện. Hãy bắt đầu bằng một câu hỏi.',
        consent: 'Bật đồng ý xử lý dữ liệu AI để sử dụng trợ lý.',
        system: 'Dữ liệu hồ sơ đã xác minh',
        model: 'Trợ lý AI',
        copy: 'Sao chép câu trả lời',
        copied: 'Đã sao chép',
        edit: 'Sửa câu hỏi',
        retry: 'Thử lại',
        helpful: 'Hữu ích',
        notHelpful: 'Chưa hữu ích',
        delete: 'Xóa cuộc trò chuyện',
        deleteTitle: 'Xóa cuộc trò chuyện?',
        cancel: 'Hủy',
        jobs: 'Việc làm đang tuyển',
        viewJob: 'Xem việc',
        remote: 'Từ xa',
        busy: 'Đang chuẩn bị câu trả lời…',
        stop: 'Dừng trả lời',
        editHint: 'Sửa câu hỏi này sẽ xóa các tin nhắn phía sau.',
        cancelEdit: 'Hủy sửa',
        copyFailed: 'Không thể sao chép câu trả lời.',
        deleteConfirm: 'Xóa cuộc trò chuyện và toàn bộ tin nhắn?',
        error: 'Trợ lý chưa thể trả lời. Hãy thử lại.',
        close: 'Đóng trợ lý',
        statusOnline: 'Đang hoạt động',
        statusLoading: 'Đang tải cuộc trò chuyện',
        statusBusy: 'Đang chuẩn bị câu trả lời',
        disclaimer: 'Hãy kiểm tra thông tin việc làm trước khi ứng tuyển.',
      };

  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const promptOptions = mode === 'CLIENT' ? employerPrompts : candidatePrompts;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!enabled) {
        setConversations([]);
        setSelectedId(null);
        setMessages([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const items = normalizeConversations(
          await clientApi<unknown>(`/ai/chat/conversations?mode=${mode}`),
          en ? 'Conversation' : 'Cuộc trò chuyện',
        );
        if (cancelled) return;
        setConversations(items);
        const selected = items[0] ?? null;
        setSelectedId(selected?.id ?? null);
        if (selected) {
          const thread = normalizeMessages(await clientApi<unknown>(
            `/ai/chat/conversations/${selected.id}/messages`,
          ));
          if (!cancelled) setMessages(thread);
        } else {
          setMessages([]);
        }
      } catch (cause) {
        if (!cancelled)
          setError(
            cause instanceof Error
              ? cause.message
              : en
                ? 'The assistant could not respond. Please try again.'
                : 'Trợ lý chưa thể trả lời. Hãy thử lại.',
          );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [enabled, mode, en]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, busy]);

  async function refreshConversations(preferId?: string) {
    const items = normalizeConversations(
      await clientApi<unknown>(`/ai/chat/conversations?mode=${mode}`),
      en ? 'Conversation' : 'Cuộc trò chuyện',
    );
    setConversations(items);
    if (preferId) setSelectedId(preferId);
  }

  async function openConversation(id: string) {
    setSelectedId(id);
    setMessages([]);
    setDraft('');
    setEditingId(null);
    setError('');
    setLoading(true);
    try {
      setMessages(
        normalizeMessages(await clientApi<unknown>(`/ai/chat/conversations/${id}/messages`)),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : strings.error);
    } finally {
      setLoading(false);
    }
  }

  async function createConversation() {
    const response = await clientApi<unknown>(
      '/ai/chat/conversations',
      {
        method: 'POST',
        body: JSON.stringify({ mode, locale: en ? 'en' : 'vi' }),
      },
    );
    const conversation = normalizeConversations([response], en ? 'Conversation' : 'Cuộc trò chuyện')[0];
    if (!conversation) throw new Error(strings.error);
    setConversations((items) => [conversation, ...items]);
    setSelectedId(conversation.id);
    setMessages([]);
    setDraft('');
    setEditingId(null);
    return conversation.id;
  }

  async function streamNewMessage(conversationId: string, body: string) {
    const controller = new AbortController();
    abortRef.current = controller;
    setStreamingText('');
    setMessages((items) => [
      ...items,
      {
        id: `pending-${Date.now()}`,
        sequence: (items.at(-1)?.sequence ?? 0) + 1,
        role: 'USER',
        body,
        feedback: null,
        source: null,
        createdAt: new Date().toISOString(),
      },
    ]);
    const response = await fetch(
      `/api/backend/ai/chat/conversations/${conversationId}/stream`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body, locale: en ? 'en' : 'vi' }),
        signal: controller.signal,
      },
    );
    if (!response.ok || !response.body) {
      const payload = await response.json().catch(() => null);
      throw new Error(
        payload?.error?.message ?? payload?.message ?? strings.error,
      );
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let receivedDone = false;
    let streamError = '';
    const handleFrame = (frame: string) => {
      const dataLine = frame
        .replace(/\r/g, '')
        .split('\n')
        .find((line) => line.startsWith('data:'));
      if (!dataLine) return;
      try {
        const event = JSON.parse(dataLine.slice(5).trim()) as {
          type?: string;
          text?: string;
          message?: string;
        };
        if (event.type === 'delta' && event.text)
          setStreamingText((value) => value + event.text);
        if (event.type === 'done') receivedDone = true;
        if (event.type === 'error')
          streamError = event.message ?? strings.error;
      } catch {
        streamError = strings.error;
      }
    };

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';
        frames.forEach(handleFrame);
      }
      buffer += decoder.decode();
      if (buffer.trim()) handleFrame(buffer);
    } finally {
      reader.releaseLock();
    }

    if (streamError) throw new Error(streamError);
    if (!controller.signal.aborted && !receivedDone) throw new Error(strings.error);
    if (controller.signal.aborted) {
      await new Promise((resolve) => window.setTimeout(resolve, 200));
    }
    setMessages(
      normalizeMessages(await clientApi<unknown>(
        `/ai/chat/conversations/${conversationId}/messages`,
      )),
    );
    await refreshConversations(conversationId);
    setStreamingText('');
  }

  function stopStreaming() {
    abortRef.current?.abort();
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!enabled || busy || body.length < 1) return;
    setBusy(true);
    setError('');
    setNotice('');
    let activeConversationId = selectedId;
    try {
      const conversationId = selectedId ?? (await createConversation());
      activeConversationId = conversationId;
      if (editingId) {
        const turn = await clientApi<ChatTurn>(
            `/ai/chat/conversations/${conversationId}/messages/${editingId}`,
            {
              method: 'PATCH',
              body: JSON.stringify({ body, locale: en ? 'en' : 'vi' }),
            },
          );
        setMessages((items) => {
          const index = items.findIndex((item) => item.id === editingId);
          return [
            ...items.slice(0, Math.max(index, 0)),
            turn.userMessage,
            turn.assistantMessage,
          ];
        });
        await refreshConversations(conversationId);
      } else {
        await streamNewMessage(conversationId, body);
      }
      setDraft('');
      setEditingId(null);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') {
        if (activeConversationId) {
          await new Promise((resolve) => window.setTimeout(resolve, 250));
          const response = await clientApi<unknown>(
            `/ai/chat/conversations/${activeConversationId}/messages`,
          ).catch(() => null);
          const savedMessages = normalizeMessages(response);
          if (savedMessages) setMessages(savedMessages);
          await refreshConversations(activeConversationId).catch(() => undefined);
        }
      } else {
        if (activeConversationId) {
          const response = await clientApi<unknown>(
            `/ai/chat/conversations/${activeConversationId}/messages`,
          ).catch(() => null);
          const savedMessages = normalizeMessages(response);
          if (savedMessages) setMessages(savedMessages);
          await refreshConversations(activeConversationId).catch(() => undefined);
        }
        setError(cause instanceof Error ? cause.message : strings.error);
      }
    } finally {
      abortRef.current = null;
      setStreamingText('');
      setBusy(false);
    }
  }

  async function retry() {
    if (!selectedId || busy) return;
    setBusy(true);
    setError('');
    try {
      await clientApi<ChatTurn>(`/ai/chat/conversations/${selectedId}/retry`, {
        method: 'POST',
        body: JSON.stringify({ mode, locale: en ? 'en' : 'vi' }),
      });
      setMessages(
        normalizeMessages(await clientApi<unknown>(`/ai/chat/conversations/${selectedId}/messages`)),
      );
      await refreshConversations(selectedId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : strings.error);
    } finally {
      setBusy(false);
    }
  }

  async function setFeedback(messageId: string, feedback: Feedback) {
    setError('');
    try {
      await clientApi(`/ai/chat/messages/${messageId}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ feedback }),
      });
      setMessages((items) =>
        items.map((item) =>
          item.id === messageId ? { ...item, feedback } : item,
        ),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : strings.error);
    }
  }

  async function removeConversation(id: string) {
    setError('');
    try {
      await clientApi(`/ai/chat/conversations/${id}`, { method: 'DELETE' });
      const remaining = conversations.filter((item) => item.id !== id);
      setConversations(remaining);
      if (selectedId === id) {
        const next = remaining[0];
        setSelectedId(next?.id ?? null);
        setMessages(
          next
            ? normalizeMessages(await clientApi<unknown>(`/ai/chat/conversations/${next.id}/messages`))
            : [],
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : strings.error);
    } finally {
      setPendingDeleteId(null);
    }
  }

  async function copyAnswer(messageId: string, body: string) {
    try {
      await navigator.clipboard.writeText(body);
      setCopiedId(messageId);
      setNotice(strings.copied);
      window.setTimeout(() => {
        setCopiedId(null);
        setNotice('');
      }, 1800);
    } catch {
      setError(strings.copyFailed);
    }
  }

  function editMessage(message: ChatMessage) {
    setDraft(message.body);
    setEditingId(message.id);
    setError('');
    document.getElementById('ai-chat-composer')?.focus();
  }

  const lastAssistantIndex = messages.findLastIndex(
    (message) => message.role === 'ASSISTANT',
  );
  const lastAssistant = messages[lastAssistantIndex];

  return (
    <Card className={`flex min-h-0 flex-col gap-0 rounded-lg py-0 shadow-none ${className ?? ''}`}>
      <CardHeader
        className={
          compact
            ? 'flex min-h-12 shrink-0 flex-row items-center justify-between gap-2 border-b border-primary-foreground/15 bg-primary px-3 py-1.5 text-primary-foreground sm:px-4'
            : 'flex shrink-0 flex-row items-center justify-between gap-4 border-b px-4 py-3 sm:px-5'
        }
      >
        <div className={compact ? 'flex min-w-0 items-center gap-2.5' : 'flex min-w-0 items-center gap-3'}>
          {compact && (
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-foreground/10 text-primary-foreground">
              <Sparkles aria-hidden="true" className="size-4" />
            </div>
          )}
          <div className={compact ? 'min-w-0 space-y-1' : 'min-w-0 space-y-1'}>
            <CardTitle className={`flex items-center gap-2 ${compact ? 'text-sm text-primary-foreground' : ''}`}>
              {!compact && <Sparkles aria-hidden="true" className="size-4 shrink-0 text-primary" />}
              {strings.title}
            </CardTitle>
            {!compact && (
              <CardDescription className="max-w-3xl truncate text-xs sm:text-sm">
                {strings.description}
              </CardDescription>
            )}
            {compact && (
              <p className="flex items-center gap-1.5 text-[10px] leading-none text-primary-foreground/75" role="status">
                <span aria-hidden="true" className={`size-1.5 rounded-full ${loading || busy ? 'animate-pulse bg-primary-foreground' : 'bg-primary-foreground/80'}`} />
                {loading ? strings.statusLoading : busy ? strings.statusBusy : strings.statusOnline}
              </p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            disabled={!enabled || busy}
            onClick={() => void createConversation().catch((cause: unknown) =>
              setError(cause instanceof Error ? cause.message : strings.error),
            )}
            type="button"
            size={compact ? 'icon-sm' : 'sm'}
            variant={compact ? 'ghost' : 'outline'}
            className={compact ? 'text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground' : 'h-9 gap-2 px-3'}
            aria-label={compact ? strings.newChat : undefined}
          >
            <MessageSquarePlus aria-hidden="true" />
            {!compact && strings.newChat}
          </Button>
          {onClose && (
            <Button
              aria-label={strings.close}
              onClick={onClose}
              size={compact ? 'icon-sm' : 'icon'}
              type="button"
              variant="ghost"
              className={compact ? 'text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground' : undefined}
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent
        className={
          compact
            ? 'flex min-h-0 flex-1 flex-col p-0'
            : 'grid min-h-0 flex-1 gap-0 p-0 md:grid-cols-[14rem_minmax(0,1fr)]'
        }
      >
        {compact && conversations.length > 0 && (
          <Collapsible
            className="shrink-0 border-b px-2 py-0"
            onOpenChange={setHistoryOpen}
            open={historyOpen}
          >
            <CollapsibleTrigger asChild>
              <Button
                className="h-7 min-h-7 w-full justify-start px-2 text-muted-foreground"
                type="button"
                variant="ghost"
              >
                <History aria-hidden="true" />
                <span>{strings.history}</span>
                <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs text-foreground">
                  {conversations.length}
                </span>
                <ChevronDown aria-hidden="true" className="size-4" />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="max-h-28 space-y-1 overflow-y-auto pt-1">
              {conversations.map((conversation) => (
                <AiChatConversationItem
                  key={conversation.id}
                  conversation={conversation}
                  selected={selectedId === conversation.id}
                  busy={busy}
                  emptyText={strings.empty}
                  deleteLabel={strings.delete}
                  onOpen={() => {
                    void openConversation(conversation.id);
                    setHistoryOpen(false);
                  }}
                  onDelete={() => setPendingDeleteId(conversation.id)}
                />
              ))}
            </CollapsibleContent>
          </Collapsible>
        )}
        {!compact && (
        <aside aria-label={strings.history} className="border-b p-2.5 md:border-b-0 md:border-r md:p-3">
          <h3 className="mb-2 px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {strings.history}
          </h3>
          <div className="flex max-h-32 gap-2 overflow-x-auto md:max-h-[calc(72svh_-_7rem)] md:flex-col md:overflow-y-auto md:overflow-x-hidden">
            {conversations.map((conversation) => (
              <AiChatConversationItem
                key={conversation.id}
                conversation={conversation}
                selected={selectedId === conversation.id}
                busy={busy}
                emptyText={strings.empty}
                deleteLabel={strings.delete}
                onOpen={() => void openConversation(conversation.id)}
                onDelete={() => setPendingDeleteId(conversation.id)}
              />
            ))}
            {!conversations.length && (
              <p className="px-2 py-3 text-sm text-muted-foreground md:leading-6">
                {strings.empty}
              </p>
            )}
          </div>
        </aside>
        )}

        <section aria-label={strings.title} className="flex min-h-0 min-w-0 flex-1 flex-col">
          {!enabled ? (
            <div className="m-4 rounded-md border border-dashed p-5 text-sm text-muted-foreground">
              {strings.consent}
            </div>
          ) : (
            <>
              <div
                aria-busy={loading || busy}
                aria-live="polite"
                className={`min-h-0 flex-1 overflow-y-auto ${compact ? 'space-y-4 bg-muted/40 p-2.5 sm:p-3' : 'space-y-4 p-3.5 sm:p-5'}`}
                role="log"
              >
                {!messages.length && !loading && (
                  <div className={`mx-auto flex max-w-xl flex-col items-center gap-3 text-center ${compact ? 'py-2' : 'py-8'}`}>
                    {!compact && (
                      <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                        {mode === 'CLIENT' ? (
                          <BriefcaseBusiness aria-hidden="true" className="size-5" />
                        ) : (
                          <Bot aria-hidden="true" className="size-5" />
                        )}
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <h3 className={`font-semibold tracking-tight ${compact ? 'text-sm' : 'text-base'}`}>{strings.welcomeTitle}</h3>
                      <p className="text-sm leading-5 text-muted-foreground">{strings.welcome}</p>
                    </div>
                    <div className={compact ? 'flex w-full gap-2 overflow-x-auto pb-1' : 'flex flex-wrap justify-center gap-2'}>
                      {promptOptions[en ? 'en' : 'vi'].map((prompt) => (
                        <Button
                          className={`h-auto whitespace-normal text-left ${compact ? 'h-8 min-h-8 max-w-[18rem] shrink-0 truncate rounded-full px-3 text-xs text-muted-foreground' : ''}`}
                          key={prompt}
                          onClick={() => setDraft(prompt)}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          {prompt}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
                {messages.map((message, index) => {
                  const assistant = message.role === 'ASSISTANT';
                  return (
                    <article
                      aria-label={assistant ? strings.model : en ? 'You' : 'Bạn'}
                      className={`flex gap-3 ${assistant ? 'justify-start' : 'justify-end'}`}
                      key={message.id}
                    >
                      {assistant && (
                        <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <Bot aria-hidden="true" className="size-4" />
                        </div>
                      )}
                      <div className={`min-w-0 max-w-[92%] space-y-2 sm:max-w-[85%] ${assistant ? '' : 'order-first'}`}>
                        <div
                          className={`rounded-lg border px-4 py-3 text-sm leading-6 ${
                            assistant
                              ? 'border-border bg-card text-card-foreground'
                              : 'border-primary bg-primary text-primary-foreground'
                          }`}
                        >
                          <AiChatMessageBody content={message.body} />
                        </div>
                        {assistant && message.source && (
                          <p className="px-1 text-xs text-muted-foreground">
                            {message.source === 'MODEL' ? strings.model : strings.system}
                          </p>
                        )}
                        {assistant && message.relatedJobs?.length ? (
                          <div className="space-y-2">
                            <h4 className="text-xs font-medium text-muted-foreground">
                              {strings.jobs}
                            </h4>
                            {message.relatedJobs.map((job) => (
                              <Card className="rounded-md shadow-none" key={job.id}>
                                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3">
                                  <div className="min-w-0">
                                    <Link className="font-medium text-primary hover:underline" href={`/jobs/${job.id}`}>
                                      {job.title}
                                    </Link>
                                    <p className="text-xs text-muted-foreground">
                                      {[job.company, job.location, job.isRemote ? strings.remote : null]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </p>
                                    {!!job.skills.length && (
                                      <p className="mt-1 truncate text-xs text-muted-foreground">
                                        {job.skills.join(' · ')}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-3">
                                    {job.compensation && (
                                      <span className="text-xs text-muted-foreground">
                                        {job.compensation}
                                      </span>
                                    )}
                                    <Button asChild size="sm" variant="outline">
                                      <Link href={`/jobs/${job.id}`}>{strings.viewJob}</Link>
                                    </Button>
                                  </div>
                                </CardContent>
                              </Card>
                            ))}
                          </div>
                        ) : null}
                        {assistant && (
                          <div className="flex flex-wrap items-center gap-1">
                            <Button
                              aria-label={strings.copy}
                              onClick={() => void copyAnswer(message.id, message.body)}
                              size="icon-sm"
                              type="button"
                              variant="ghost"
                            >
                              {copiedId === message.id ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                            </Button>
                            <Button
                              aria-label={strings.helpful}
                              aria-pressed={message.feedback === 'HELPFUL'}
                              onClick={() => void setFeedback(message.id, 'HELPFUL')}
                              size="icon-sm"
                              type="button"
                              variant={message.feedback === 'HELPFUL' ? 'soft' : 'ghost'}
                            >
                              <ThumbsUp aria-hidden="true" />
                            </Button>
                            <Button
                              aria-label={strings.notHelpful}
                              aria-pressed={message.feedback === 'NOT_HELPFUL'}
                              onClick={() => void setFeedback(message.id, 'NOT_HELPFUL')}
                              size="icon-sm"
                              type="button"
                              variant={message.feedback === 'NOT_HELPFUL' ? 'soft' : 'ghost'}
                            >
                              <ThumbsDown aria-hidden="true" />
                            </Button>
                            {index === lastAssistantIndex && (
                              <Button
                                onClick={() => void retry()}
                                size="sm"
                                type="button"
                                variant="ghost"
                              >
                                <RotateCcw aria-hidden="true" />
                                {strings.retry}
                              </Button>
                            )}
                          </div>
                        )}
                        {!assistant && (
                          <div className="flex justify-end">
                            {index === messages.length - 1 && !busy && (
                              <Button
                                aria-label={strings.retry}
                                onClick={() => void retry()}
                                size="icon-sm"
                                type="button"
                                variant="ghost"
                              >
                                <RotateCcw aria-hidden="true" />
                              </Button>
                            )}
                            <Button
                              aria-label={strings.edit}
                              onClick={() => editMessage(message)}
                              size="icon-sm"
                              type="button"
                              variant="ghost"
                            >
                              <Pencil aria-hidden="true" />
                            </Button>
                          </div>
                        )}
                      </div>
                      {!assistant && (
                        <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                          <UserRound aria-hidden="true" className="size-4" />
                        </div>
                      )}
                    </article>
                  );
                })}
                {streamingText && (
                  <article aria-label={strings.model} className="flex gap-3 justify-start">
                    <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Bot aria-hidden="true" className="size-4" />
                    </div>
                    <div className="min-w-0 max-w-[92%] space-y-2 sm:max-w-[85%]">
                      <div className="rounded-lg border border-border bg-card px-4 py-3 text-sm leading-6 text-card-foreground">
                        <AiChatMessageBody content={streamingText} />
                        <span aria-hidden="true" className="animate-pulse">▍</span>
                      </div>
                    </div>
                  </article>
                )}
                {busy && !streamingText && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                    <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                    {strings.busy}
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
              {lastAssistant?.suggestions?.length ? (
              <div className={compact ? 'flex max-w-full shrink-0 gap-2 overflow-x-auto border-t px-3 py-2' : 'flex max-w-full shrink-0 gap-2 overflow-x-auto border-t px-3 py-2.5 sm:px-5'}>
                  {lastAssistant.suggestions.map((suggestion) => (
                    <Button
                      className={compact ? 'h-8 max-w-[18rem] shrink-0 truncate whitespace-nowrap px-3 text-xs' : 'h-auto whitespace-normal text-left'}
                      key={suggestion}
                      onClick={() => setDraft(suggestion)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      {suggestion}
                    </Button>
                  ))}
                </div>
              ) : null}
              <form className={`space-y-1.5 border-t bg-card ${compact ? 'p-2.5' : 'p-3 sm:px-5 sm:py-3'}`} onSubmit={submit}>
                {editingId && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>{strings.editHint}</span>
                    <Button
                      onClick={() => {
                        setEditingId(null);
                        setDraft('');
                      }}
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      {strings.cancelEdit}
                    </Button>
                  </div>
                )}
                {error && (
                  <p className="text-sm text-destructive" role="alert">{error}</p>
                )}
                {notice && (
                  <p className="text-xs text-muted-foreground" role="status">{notice}</p>
                )}
                <div className="flex items-end gap-2">
                  <Textarea
                    aria-label={strings.placeholder}
                    className={compact ? 'min-h-10 max-h-24 resize-none' : 'max-h-32 min-h-11 resize-y'}
                    disabled={!enabled || busy || loading}
                    id="ai-chat-composer"
                    maxLength={2000}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                    placeholder={strings.placeholder}
                    value={draft}
                  />
                  <Button
                    aria-label={busy ? strings.stop : strings.send}
                    disabled={!enabled || loading || (!busy && !draft.trim())}
                    onClick={busy ? stopStreaming : undefined}
                    size="icon"
                    type={busy ? 'button' : 'submit'}
                  >
                    {busy ? (
                      <Square aria-hidden="true" />
                    ) : (
                      <Send aria-hidden="true" />
                    )}
                  </Button>
                </div>
                {compact && (
                  <div className="flex min-w-0 items-center justify-between gap-2 text-[10px] leading-4 text-muted-foreground">
                    <p className="min-w-0 truncate">{strings.disclaimer}</p>
                    <p className="shrink-0">{draft.length}/2000</p>
                  </div>
                )}
                {!compact && (
                  <p className="text-right text-xs text-muted-foreground">
                    {draft.length}/2000
                  </p>
                )}
              </form>
            </>
          )}
        </section>
      </CardContent>
      <ConfirmActionDialog
        open={pendingDeleteId !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteId(null);
        }}
        title={strings.deleteTitle}
        description={strings.deleteConfirm}
        confirmLabel={strings.delete}
        cancelLabel={strings.cancel}
        destructive
        onConfirm={() => {
          if (pendingDeleteId) void removeConversation(pendingDeleteId);
        }}
      />
    </Card>
  );
}
