"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { cn, resolveAssetUrl } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAppSelector } from "@/store/hooks";
import { useChatStore } from "../_lib/chat-store";
import { AttachmentList } from "./FileCard";
import TimeSeparator, { getDateLabel } from "./TimeSeparator";
import MessageStatus from "./MessageStatus";
import QuickMessageActions, { QuickMessageMenu } from "./QuickMessageActions";
import ReplyQuote from "./ReplyQuote";
import DeletedMessage from "./DeletedMessage";
import SelectableMessage from "./SelectableMessage";
import type { ChatMessage } from "../_lib/chat-types";
import { revalidate, ROUTE_TTL_MS } from "../_lib/workspace-cache";

// ---------------------------------------------------------------------------
// DMThread — the messages of one direct-message conversation, files included.
// Loads the conversation and keeps it fresh while it is open (the file cards
// download from the files service by file id, see FileCard). Scrolling to the
// top loads older messages, from the local cache first, then the server.
// ---------------------------------------------------------------------------

const EMPTY: ChatMessage[] = [];
const POLL_MS = 8000;
const SAFETY_POLL_MS = 60_000;

export default function DMThread({ dmId, currentUserId }: { dmId: string; currentUserId: string }) {
  const currAvatarUrl = useAppSelector((s) => s.accounts.currAccount?.avatar_url);
  const messages = useChatStore((s) => s.dmMessages[dmId]) ?? EMPTY;
  const fetchDMMessages = useChatStore((s) => s.fetchDMMessages);
  const members = useChatStore((s) => s.members);
  const directMessages = useChatStore((s) => s.directMessages);
  const dmParticipants = useMemo(
    () => directMessages.find((d) => d.id === dmId)?.participants ?? [],
    [directMessages, dmId],
  );
  const hasMore = useChatStore((s) => s.messageHasMore[dmId] ?? false);
  const isLoadingOlder = useChatStore((s) => s.isLoadingOlder);
  const fetchOlderDMMessages = useChatStore((s) => s.fetchOlderDMMessages);
  const endRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  /** Scroll position before an older page was added above, to keep the same messages in view. */
  const anchorRef = useRef<{ height: number; top: number } | null>(null);

  useEffect(() => {
    let last = Date.now();
    // Re-opening a DM within ROUTE_TTL_MS shows the cached messages without calling the API again.
    const refresh = (force = true) => {
      last = Date.now();
      void revalidate(`dm-messages:${dmId}`, () => fetchDMMessages(dmId), ROUTE_TTL_MS, force);
    };
    refresh(false);
    // New messages arrive over the WebSocket (dm.message.created); the poll only catches edits and deletes made
    // elsewhere, and is a delta request that returns nothing when nothing changed. Without a live socket it runs faster.
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const live = useChatStore.getState()._ws?.readyState === WebSocket.OPEN;
      if (live && Date.now() - last < SAFETY_POLL_MS) return;
      refresh();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh(false);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [dmId, fetchDMMessages]);

  // Follow the newest message only: an older page added on top must not jump to the bottom.
  const lastId = messages[messages.length - 1]?.id;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lastId]);

  useEffect(() => {
    const sentinel = topRef.current;
    if (!sentinel || !hasMore || isLoadingOlder) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        const viewport = sentinel.closest("[data-radix-scroll-area-viewport]") as HTMLElement | null;
        if (viewport) anchorRef.current = { height: viewport.scrollHeight, top: viewport.scrollTop };
        void fetchOlderDMMessages(dmId);
      },
      { threshold: 0.1 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [dmId, hasMore, isLoadingOlder, fetchOlderDMMessages]);

  const firstId = messages[0]?.id;
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const viewport = topRef.current?.closest("[data-radix-scroll-area-viewport]") as HTMLElement | null;
    if (!anchor || !viewport) return;
    anchorRef.current = null;
    viewport.scrollTop = anchor.top + (viewport.scrollHeight - anchor.height);
  }, [firstId]);

  // Deleted messages stay as "deleted by <name>" placeholders; only an empty leftover of a failed send is hidden.
  const visible = useMemo(() => messages.filter((m) => !m.isDeleted || m.attachments.length > 0 || m.deletedBy), [messages]);

  let lastDay = "";
  return (
    <div className="space-y-1 pb-2">
      <div ref={topRef} className="h-1" />
      {visible.map((m, i) => {
        const day = new Date(m.createdAt).toDateString();
        const showDay = day !== lastDay;
        lastDay = day;
        const mine = m.authorId.toLowerCase() === currentUserId.toLowerCase();
        const prev = visible[i - 1];
        const grouped = !showDay && prev && prev.authorId === m.authorId && Date.parse(m.createdAt) - Date.parse(prev.createdAt) < 5 * 60_000;
        // A file message's text is just the file name (or an optional caption): keep it only when it adds something.
        const hideText = m.attachments.length > 0 && m.attachments.some((a) => a.name === m.content);
        return (
          <React.Fragment key={m.id}>
            {showDay && <TimeSeparator label={getDateLabel(new Date(m.createdAt))} />}
            <SelectableMessage conversationId={dmId} messageId={m.id}>
            {/* Right-click / long-press: the row's actions (the hover toolbar is off on touch screens) */}
            <QuickMessageMenu message={m}>
            <div
              id={`msg-${m.id}`}
              className={cn("group relative flex gap-2.5 rounded-md px-1 hover:bg-accent/30", grouped ? "pt-0" : "pt-2")}
            >
              <QuickMessageActions message={m} />
              <div className="w-8 shrink-0">
                {!grouped && (() => {
                  const senderLower = (m.authorId || "").toLowerCase();
                  const senderAvatar =
                    resolveAssetUrl(
                      m.authorAvatar ||
                      dmParticipants.find((p) => p.userId?.toLowerCase() === senderLower)?.avatar ||
                      members.find((mem) => mem.email?.toLowerCase() === senderLower)?.avatar ||
                      (mine ? currAvatarUrl : undefined),
                    );
                  return (
                    <Avatar className="size-8">
                      {senderAvatar ? (
                        <AvatarImage src={senderAvatar} alt={m.authorName || m.authorId} className="object-cover" />
                      ) : null}
                      <AvatarFallback className={cn("text-xs font-semibold", mine ? "bg-primary/15 text-primary" : "bg-accent")}>
                        {(m.authorName || m.authorId || "?").charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  );
                })()}
              </div>
              <div className="min-w-0 flex-1">
                {!grouped && (() => {
                  const senderLower = (m.authorId || "").toLowerCase();
                  const senderCustomStatus =
                    dmParticipants.find((p) => p.userId?.toLowerCase() === senderLower)?.customStatus ||
                    members.find((mem) => mem.email?.toLowerCase() === senderLower)?.customStatus;
                  return (
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-sm font-semibold">{mine ? "You" : m.authorName || m.authorId}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                      {senderCustomStatus && (
                        <span
                          title={senderCustomStatus}
                          className="inline-flex items-center rounded-full border border-border/60 bg-accent/50 px-1.5 py-0 text-[10px] text-muted-foreground truncate max-w-[220px]"
                        >
                          {senderCustomStatus}
                        </span>
                      )}
                    </div>
                  );
                })()}
                {m.replyTo && !m.isDeleted && <ReplyQuote reply={m.replyTo} className="mb-1 max-w-md" />}
                {m.isDeleted ? (
                  <DeletedMessage message={m} />
                ) : (
                  !hideText && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{m.content}</p>
                )}
                <AttachmentList attachments={m.attachments} />
              </div>
              <MessageStatus message={m} conversationId={dmId} me={currentUserId} className="self-end pb-0.5" />
            </div>
            </QuickMessageMenu>
            </SelectableMessage>
          </React.Fragment>
        );
      })}
      <div ref={endRef} />
    </div>
  );
}
