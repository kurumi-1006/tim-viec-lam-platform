'use client';

import { ToastFeedback } from '@/components/toast-provider';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocale } from 'next-intl';
import { io, type Socket } from 'socket.io-client';
import { clientApi } from '@/lib/client-api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, BriefcaseBusiness, CircleHelp, LoaderCircle, MessageCircle, RefreshCw, Search, Send, Wifi, WifiOff } from 'lucide-react';

type Page<T> = { items: T[]; total?: number };
type Conversation = {
  id: string;
  contract: { job: { title: string } };
  messages: { body: string; senderId: string; createdAt: string }[];
};
type Message = { id: string; body: string; senderId: string; createdAt: string };

function ErrorNotice({ message }: { message: string }) {
  return <ToastFeedback message={message} type="error" />;
}
export function ChatWorkspace({ userId }: { userId: string }) {
  const locale = useLocale();
  const en = locale === 'en';
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [messagesError, setMessagesError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [liveState, setLiveState] = useState<
    'connecting' | 'online' | 'offline'
  >('connecting');
  const socketRef = useRef<Socket | null>(null);
  const selectedIdRef = useRef(selectedId);
  const draftRef = useRef(body);
  const draftVersionRef = useRef(0);
  const deliveredMessageKeyRef = useRef<string | null>(null);
  const messageEndRef = useRef<HTMLDivElement | null>(null);
  const pendingMessageRef = useRef<{
    conversationId: string;
    body: string;
    idempotencyKey: string;
    draftVersion: number;
  } | null>(null);

  const copy = en
    ? {
        title: 'Messages', inbox: 'Inbox', search: 'Search by project or message', empty: 'No conversations yet', emptyText: 'A conversation becomes available when a contract is created.', select: 'Choose a conversation', selectText: 'Select a project on the left to view its messages.', fallback: 'Using backup connection', connecting: 'Connecting…', live: 'Live connection', contract: 'Contract conversation', you: 'You', partner: 'Project partner', beginning: 'Start the conversation', composer: 'Write a message…', send: 'Send message', sending: 'Sending…', retry: 'Retry', messagesFailed: 'Messages could not be loaded.', noMatch: 'No conversations match your search.', loading: 'Loading conversations…', loadingMessages: 'Loading messages…', onlineHelp: 'Messages update in real time when available. Sending falls back to the API when realtime is offline.', back: 'Back to inbox', messageCount: 'messages', character: 'characters', sendError: 'Could not send your message.',
      }
    : {
        title: 'Tin nhắn', inbox: 'Hộp thư', search: 'Tìm theo dự án hoặc nội dung tin nhắn', empty: 'Chưa có cuộc trò chuyện', emptyText: 'Cuộc trò chuyện sẽ mở khi hợp đồng được tạo.', select: 'Chọn một cuộc trò chuyện', selectText: 'Chọn dự án bên trái để xem tin nhắn.', fallback: 'Đang dùng kết nối dự phòng', connecting: 'Đang kết nối…', live: 'Đã kết nối realtime', contract: 'Trao đổi theo hợp đồng', you: 'Bạn', partner: 'Đối tác dự án', beginning: 'Bắt đầu cuộc trò chuyện', composer: 'Viết tin nhắn…', send: 'Gửi tin nhắn', sending: 'Đang gửi…', retry: 'Thử tải lại', messagesFailed: 'Không thể tải tin nhắn.', noMatch: 'Không có cuộc trò chuyện phù hợp.', loading: 'Đang tải cuộc trò chuyện…', loadingMessages: 'Đang tải tin nhắn…', onlineHelp: 'Tin nhắn được cập nhật realtime khi có kết nối. Khi realtime mất kết nối, việc gửi chuyển sang API.', back: 'Quay lại hộp thư', messageCount: 'tin nhắn', character: 'ký tự', sendError: 'Không thể gửi tin nhắn.',
      };

  async function loadConversations(loadActiveMessages = true) {
    if (loadActiveMessages) setLoadingConversations(true);
    try {
      const page = await clientApi<Page<Conversation>>(
        '/conversations?limit=100',
      );
      const items = page.items ?? [];
      setConversations(items);
      const activeId = selectedIdRef.current;
      const next = items.some((item) => item.id === activeId)
        ? activeId
        : (items[0]?.id ?? '');
      setSelectedId(next);
      selectedIdRef.current = next;
      if (loadActiveMessages && next) await loadMessages(next);
      else if (!next) setMessages([]);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : (en ? 'Could not load conversations.' : 'Không thể tải cuộc trò chuyện.'),
      );
    } finally {
      if (loadActiveMessages) setLoadingConversations(false);
    }
  }

  async function loadMessages(id: string) {
    setLoadingMessages(true);
    setError('');
    setMessagesError('');
    try {
      const page = await clientApi<Page<Message>>(
        `/conversations/${id}/messages?limit=100`,
      );
      if (selectedIdRef.current === id) setMessages(page.items ?? []);
    } catch (cause) {
      setMessagesError(cause instanceof Error ? cause.message : copy.messagesFailed);
      setError(
        cause instanceof Error ? cause.message : copy.messagesFailed,
      );
    } finally {
      if (selectedIdRef.current === id) setLoadingMessages(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadConversations(); /* Load initial conversation list. */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  useEffect(() => {
    const apiBase = process.env.NEXT_PUBLIC_SOCKET_URL;
    const socketUrl =
      apiBase ||
      (typeof window !== 'undefined'
        ? `${window.location.protocol}//${window.location.hostname}:3000`
        : 'http://localhost:3000');
    const socket = io(`${socketUrl}/chat`, {
      transports: ['websocket'],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 5,
      timeout: 8000,
    });
    socketRef.current = socket;
    socket.on('connect', () => setLiveState('online'));
    socket.on('disconnect', () => setLiveState('offline'));
    socket.on('connect_error', () => setLiveState('offline'));
    socket.on(
      'message:new',
      (incoming: Message & { conversationId?: string }) => {
        const pendingMessage = pendingMessageRef.current;
        if (
          pendingMessage &&
          pendingMessage.conversationId === incoming.conversationId &&
          pendingMessage.body === incoming.body &&
          incoming.senderId === userId
        ) {
          deliveredMessageKeyRef.current = pendingMessage.idempotencyKey;
          pendingMessageRef.current = null;
          if (
            draftVersionRef.current === pendingMessage.draftVersion &&
            draftRef.current.trim() === pendingMessage.body
          ) {
            draftRef.current = '';
            setBody('');
          }
          setError('');
        }
        if (incoming.conversationId !== selectedIdRef.current) {
          void loadConversations(false);
          return;
        }
        setMessages((current) =>
          current.some((message) => message.id === incoming.id)
            ? current
            : [...current, incoming],
        );
        void loadConversations(false);
      },
    );
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
    // Socket is shared for this mounted chat workspace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedId && socketRef.current?.connected) {
      socketRef.current.emit('conversation:join', {
        conversationId: selectedId,
      });
    }
  }, [selectedId, liveState]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedBody = body.trim();
    if (busy || !selectedId || !normalizedBody) return;
    let pendingMessage = pendingMessageRef.current;
    if (
      !pendingMessage ||
      pendingMessage.conversationId !== selectedId ||
      pendingMessage.body !== normalizedBody
    ) {
      pendingMessage = {
        conversationId: selectedId,
        body: normalizedBody,
        idempotencyKey: crypto.randomUUID(),
        draftVersion: draftVersionRef.current,
      };
      pendingMessageRef.current = pendingMessage;
    } else {
      pendingMessage.draftVersion = draftVersionRef.current;
    }
    deliveredMessageKeyRef.current = null;
    const submittedBody = body;
    draftRef.current = '';
    setBody('');
    setBusy(true);
    setError('');
    try {
      if (socketRef.current?.connected) {
        await new Promise<void>((resolve, reject) => {
          socketRef.current!.timeout(8000).emit(
            'message:send',
            {
              conversationId: selectedId,
              body: normalizedBody,
              idempotencyKey: pendingMessage.idempotencyKey,
            },
            (
              error: Error | null,
              response?: { event?: string; data?: { id?: string } | string },
            ) => {
              if (error)
                return reject(
                  new Error(en ? 'Realtime did not respond. Please retry.' : 'Realtime không phản hồi. Hãy thử gửi lại.'),
                );
              if (response?.event === 'error')
                return reject(
                  new Error(
                    typeof response.data === 'string'
                      ? response.data
                      : 'Không thể gửi tin nhắn.',
                  ),
                );
              resolve();
            },
          );
        });
      } else {
        await clientApi(`/conversations/${selectedId}/messages`, {
          method: 'POST',
          body: JSON.stringify({
            body: normalizedBody,
            idempotencyKey: pendingMessage.idempotencyKey,
          }),
        });
      }
      pendingMessageRef.current = null;
      deliveredMessageKeyRef.current = null;
      await loadMessages(selectedId);
      await loadConversations(false);
    } catch (cause) {
      const deliveredByRealtime =
        deliveredMessageKeyRef.current === pendingMessage.idempotencyKey;
      if (deliveredByRealtime) {
        pendingMessageRef.current = null;
        deliveredMessageKeyRef.current = null;
        setError('');
      } else {
        if (!draftRef.current) {
          draftRef.current = submittedBody;
          setBody(submittedBody);
        }
        setError(
          cause instanceof Error ? cause.message : copy.sendError,
        );
      }
    } finally {
      setBusy(false);
    }
  }

  const filteredConversations = conversations.filter((conversation) => {
    const lastMessage = conversation.messages.at(-1)?.body ?? '';
    const haystack = `${conversation.contract.job.title} ${lastMessage}`.toLocaleLowerCase(en ? 'en' : 'vi');
    return haystack.includes(query.trim().toLocaleLowerCase(en ? 'en' : 'vi'));
  });
  const selectedConversation = conversations.find((conversation) => conversation.id === selectedId);
  const formatTime = (value?: string) => {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(en ? 'en-US' : 'vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
  };

  return (
    <section className="space-y-5" aria-label={copy.title}>
      <header className="flex justify-end">
        <Badge variant={liveState === 'online' ? 'secondary' : liveState === 'connecting' ? 'outline' : 'destructive'} className="w-fit gap-1.5 px-3 py-1.5" role="status">{liveState === 'online' ? <Wifi className="size-3.5" /> : liveState === 'connecting' ? <LoaderCircle className="size-3.5 animate-spin" /> : <WifiOff className="size-3.5" />}{liveState === 'online' ? copy.live : liveState === 'connecting' ? copy.connecting : copy.fallback}</Badge>
      </header>
      <ErrorNotice message={error} />
      <div className="grid min-h-[620px] overflow-hidden rounded-xl border bg-card md:grid-cols-[300px_minmax(0,1fr)]">
        <aside className={`${selectedId ? 'hidden md:flex' : 'flex'} min-h-0 flex-col border-b md:border-b-0 md:border-r`} aria-label={copy.inbox}>
          <div className="space-y-3 border-b p-4"><div className="flex items-center justify-between"><h3 className="font-semibold">{copy.inbox}</h3><Badge variant="secondary">{conversations.length}</Badge></div><div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label={copy.search} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.search} className="pl-9" /></div></div>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
            {loadingConversations && <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />{copy.loading}</div>}
            {!loadingConversations && filteredConversations.map((conversation) => {
              const lastMessage = conversation.messages.at(-1);
              return <button type="button" key={conversation.id} aria-current={selectedId === conversation.id ? 'true' : undefined} className={`w-full rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selectedId === conversation.id ? 'border-primary/30 bg-primary/5' : 'border-transparent hover:bg-muted/60'}`} onClick={() => { setSelectedId(conversation.id); selectedIdRef.current = conversation.id; setMessages([]); setLoadingMessages(true); void loadMessages(conversation.id); }}>
                <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><BriefcaseBusiness className="size-4" /></span><span className="min-w-0 flex-1"><span className="flex items-start justify-between gap-2"><strong className="line-clamp-2 text-sm font-medium">{conversation.contract.job.title}</strong><time className="shrink-0 text-[11px] text-muted-foreground">{formatTime(lastMessage?.createdAt)}</time></span><span className="mt-1 block truncate text-xs text-muted-foreground">{lastMessage?.body ?? copy.beginning}</span><span className="mt-2 block text-[11px] text-muted-foreground">{copy.contract}</span></span></div>
              </button>;
            })}
            {!loadingConversations && !filteredConversations.length && <div className="px-4 py-8 text-center"><CircleHelp className="mx-auto size-6 text-muted-foreground" /><p className="mt-2 text-sm font-medium">{conversations.length ? copy.noMatch : copy.empty}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{conversations.length ? '' : copy.emptyText}</p></div>}
          </div>
        </aside>

        <div className={`${selectedId ? 'flex' : 'hidden md:flex'} min-h-[620px] min-w-0 flex-col`}>
          {selectedId ? <>
            <div className="flex items-center gap-3 border-b px-4 py-3 sm:px-5"><Button className="md:hidden" type="button" variant="ghost" size="icon" onClick={() => setSelectedId('')} aria-label={copy.back}><ArrowLeft className="size-4" /></Button><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><BriefcaseBusiness className="size-4" /></span><div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold">{selectedConversation?.contract.job.title ?? copy.contract}</h3><p className="text-xs text-muted-foreground">{copy.contract}</p></div><span className="hidden max-w-64 text-right text-xs leading-5 text-muted-foreground lg:block">{copy.onlineHelp}</span></div>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-muted/10 px-4 py-5 sm:px-6" aria-live="polite" aria-relevant="additions text">
              {loadingMessages ? <div className="m-auto flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />{copy.loadingMessages}</div> : messagesError ? <div className="m-auto max-w-sm text-center"><CircleHelp className="mx-auto size-6 text-muted-foreground" /><p className="mt-2 text-sm font-medium">{copy.messagesFailed}</p><p className="mt-1 text-xs text-muted-foreground">{messagesError}</p><Button className="mt-3" size="sm" variant="outline" onClick={() => void loadMessages(selectedId)}><RefreshCw className="size-4" />{copy.retry}</Button></div> : messages.length ? messages.map((message) => {
                const mine = message.senderId === userId;
                return <article key={message.id} className={`flex max-w-[88%] flex-col gap-1 sm:max-w-[75%] ${mine ? 'ml-auto items-end' : 'mr-auto items-start'}`}><span className="px-1 text-[11px] text-muted-foreground">{mine ? copy.you : copy.partner}</span><div className={`rounded-2xl px-4 py-2.5 ${mine ? 'rounded-br-sm bg-primary text-primary-foreground' : 'rounded-bl-sm border bg-card text-foreground'}`}><p className="whitespace-pre-wrap break-words text-sm leading-6">{message.body}</p></div><time className="px-1 text-[10px] text-muted-foreground">{formatTime(message.createdAt)}</time></article>;
              }) : <div className="m-auto max-w-sm text-center"><span className="mx-auto grid size-12 place-items-center rounded-full bg-muted text-muted-foreground"><MessageCircle className="size-5" /></span><h4 className="mt-3 text-sm font-medium">{copy.beginning}</h4><p className="mt-1 text-xs leading-5 text-muted-foreground">{en ? 'Keep messages focused on the work in this contract.' : 'Hãy trao đổi rõ ràng về công việc trong hợp đồng này.'}</p></div>}
              <div ref={messageEndRef} aria-hidden="true" />
            </div>
            <form className="border-t bg-card p-3 sm:p-4" onSubmit={(event) => void send(event)}>
              <div className="flex items-end gap-2"><Label className="sr-only" htmlFor="chat-message">{copy.composer}</Label><Textarea id="chat-message" rows={2} maxLength={4000} required value={body} onChange={(event) => { draftVersionRef.current += 1; draftRef.current = event.target.value; setBody(event.target.value); }} placeholder={copy.composer} className="max-h-36 min-h-12 resize-y" onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} /><Button disabled={busy || !body.trim()} aria-label={busy ? copy.sending : copy.send} title={busy ? copy.sending : copy.send} className="size-12 shrink-0"><Send className="size-4" /><span className="sr-only">{busy ? copy.sending : copy.send}</span></Button></div>
              <div className="mt-2 flex items-center justify-between gap-3"><p className="text-[11px] leading-4 text-muted-foreground">{copy.onlineHelp}</p><span className="shrink-0 text-[11px] text-muted-foreground">{body.length}/4000 {copy.character}</span></div>
            </form>
          </> : <div className="m-auto hidden max-w-sm text-center md:block"><span className="mx-auto grid size-14 place-items-center rounded-full bg-primary/10 text-primary"><MessageCircle className="size-6" /></span><h3 className="mt-4 font-semibold">{copy.select}</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">{copy.selectText}</p></div>}
        </div>
      </div>
    </section>
  );
}
