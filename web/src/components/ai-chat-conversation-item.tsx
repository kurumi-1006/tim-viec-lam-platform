'use client';

import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ChatConversation } from './ai-chat-workspace';

export function AiChatConversationItem({
  conversation,
  selected,
  busy,
  emptyText,
  deleteLabel,
  onOpen,
  onDelete,
}: {
  conversation: ChatConversation;
  selected: boolean;
  busy: boolean;
  emptyText: string;
  deleteLabel: string;
  onOpen: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      className={`group flex min-w-0 items-center gap-1 rounded-md border p-1 ${
        selected
          ? 'border-primary/40 bg-accent'
          : 'border-transparent hover:border-border hover:bg-muted/60'
      }`}
    >
      <button
        aria-current={selected ? 'page' : undefined}
        className="min-w-0 flex-1 rounded px-2 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={onOpen}
        disabled={busy}
        type="button"
      >
        <span className="block truncate text-sm font-medium">
          {conversation.title}
        </span>
        <span className="mt-1 block truncate text-xs text-muted-foreground">
          {conversation.messages[0]?.body ?? emptyText}
        </span>
      </button>
      <Button
        aria-label={deleteLabel}
        className="opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
        onClick={onDelete}
        disabled={busy}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <Trash2 aria-hidden="true" />
      </Button>
    </div>
  );
}
