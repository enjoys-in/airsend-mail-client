"use client";

import React from "react";
import { CheckSquare, Copy, Forward, Reply } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useChatStore } from "../_lib/chat-store";
import { useSelection } from "../_lib/selection-store";
import { isValidUUID } from "../_lib/api";
import type { ChatMessage } from "../_lib/chat-types";

// ---------------------------------------------------------------------------
// QuickMessageActions — hover toolbar for messages that have no channel
// permissions to consult (DMs): Reply, Forward, Select, Copy.
// The parent must be `relative group`. QuickMessageMenu offers the same
// actions on right-click and long-press: the touch way to them, as touch
// screens have no hover (the toolbar is off there).
// ---------------------------------------------------------------------------

const BUTTON = cn(
  "flex size-7 items-center justify-center rounded-sm text-muted-foreground",
  "hover:bg-accent hover:text-foreground",
);
const TOOLBAR = cn(
  "absolute -top-3 right-2 z-10 flex items-center gap-0.5 rounded-md border border-border/60 bg-popover p-0.5",
  "opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:hidden",
);

function ActionButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={BUTTON}
    >
      {children}
    </button>
  );
}

/** The four actions, or null while the message isn't on the server yet (sending / failed) or is deleted. */
function useQuickActions(message: ChatMessage) {
  const setReplyingTo = useChatStore((s) => s.setReplyingTo);
  const openForward = useSelection((s) => s.openForward);
  const start = useSelection((s) => s.start);

  if (message.isDeleted || !isValidUUID(message.id)) return null;

  return {
    reply: () => setReplyingTo(message),
    forward: () => openForward(message.channelId, [message.id]),
    select: () => start(message.channelId, message.id),
    copy: () =>
      navigator.clipboard
        .writeText(message.content)
        .then(() => toast.success("Message copied"))
        .catch(() => toast.error("Could not copy to the clipboard")),
  };
}

export default function QuickMessageActions({ message }: { message: ChatMessage }) {
  const a = useQuickActions(message);
  if (!a) return null;

  return (
    <div className={TOOLBAR}>
      <ActionButton label="Reply" onClick={a.reply}>
        <Reply className="size-3.5" />
      </ActionButton>
      <ActionButton label="Forward" onClick={a.forward}>
        <Forward className="size-3.5" />
      </ActionButton>
      <ActionButton label="Select messages" onClick={a.select}>
        <CheckSquare className="size-3.5" />
      </ActionButton>
      <ActionButton label="Copy text" onClick={a.copy}>
        <Copy className="size-3.5" />
      </ActionButton>
    </div>
  );
}

const ITEM = "gap-2.5 text-xs py-1.5 cursor-pointer rounded-lg";

/** Right-click / long-press menu with the toolbar's actions. `children` is the message row (one element). */
export function QuickMessageMenu({ message, children }: { message: ChatMessage; children: React.ReactElement }) {
  const a = useQuickActions(message);
  if (!a) return children;

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-52 rounded-xl p-1.5">
        <ContextMenuItem onClick={a.reply} className={ITEM}>
          <Reply className="size-3.5 text-muted-foreground" />
          <span>Reply</span>
        </ContextMenuItem>
        <ContextMenuSeparator className="my-1 bg-border/60" />
        <ContextMenuItem onClick={a.forward} className={ITEM}>
          <Forward className="size-3.5 text-muted-foreground" />
          <span>Forward</span>
        </ContextMenuItem>
        <ContextMenuItem onClick={a.select} className={ITEM}>
          <CheckSquare className="size-3.5 text-muted-foreground" />
          <span>Select Messages</span>
        </ContextMenuItem>
        <ContextMenuItem onClick={a.copy} className={ITEM}>
          <Copy className="size-3.5 text-muted-foreground" />
          <span>Copy Text</span>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
