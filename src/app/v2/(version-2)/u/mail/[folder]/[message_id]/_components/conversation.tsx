"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import moment from "moment";
import { ChevronsUpDown } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useOwnAvatar } from "@/hooks/use-own-avatar";
import { isFromAddress } from "@/lib/mail/header-fields";
import { cn } from "@/lib/utils";
import { API } from "@/lib/api/handler";
import { airsendDB } from "@/db";
import { useMailStore } from "@/store/mails";
import type { GetAllMailsPayload } from "@/lib/types/mail.interface";
import { conversationLayout, initiallyExpanded } from "@/lib/mail/conversation-layout";
import { getAvatarColor } from "../../_components/DomainFavicon";
import { VerifiedSenderTick } from "../../_components/VerifiedSenderTick";
import { isVerifiedSender } from "@/lib/mail/mail-categories";
import { canonicalSystemPath } from "@/lib/mail/mailbox-aliases";
import MailBody from "./decoding-component";
import { recipientSummary } from "./recipient-summary";

/** "Name <address>" or a bare address: the name to show, and the address. */
function sender(from: string | null | undefined): { name: string; address: string } {
  const value = String(from ?? "").trim();
  const match = value.match(/^"?(.*?)"?\s*<([^>]+)>$/);
  if (match) return { name: match[1].trim() || match[2], address: match[2].trim() };
  return { name: value, address: value };
}

const when = (m: GetAllMailsPayload) => moment(m.timestamp || m.created_at);

/**
 * The opened mail with the rest of its conversation (GET /mail-thread/:id), oldest first: your replies (Sent) in
 * between, the opened and unread mails expanded, the others one line each that opens on a click. Each body loads on
 * its own (lib/mail/load-raw-mail, cached). A mail alone in its conversation is shown as before (`children`).
 */
export default function Conversation({
  message_id,
  children,
}: {
  message_id: string;
  /** The opened mail's body, as the page renders it. */
  children: React.ReactNode;
}) {
  const activeSharedMailbox = useMailStore((s) => s.activeSharedMailbox);
  const mailbox = (activeSharedMailbox || airsendDB.getMailAccount() || "").toLowerCase();
  const own = useOwnAvatar();
  const [messages, setMessages] = useState<GetAllMailsPayload[] | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const openedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    setMessages(null);
    setShowAll(false);
    API.getMailThread(message_id, mailbox || null)
      .then(({ data }) => {
        if (cancelled || !data?.success) return;
        const list = (data.result?.messages ?? []) as GetAllMailsPayload[];
        setMessages(list);
        setExpanded(initiallyExpanded(list, message_id));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [message_id, mailbox]);

  const items = useMemo(() => (messages ? conversationLayout(messages, expanded, showAll) : []), [messages, expanded, showAll]);

  // The opened mail in view: in a long conversation it is near the end
  useEffect(() => {
    if (messages && messages.length > 1) openedRef.current?.scrollIntoView({ block: "start" });
  }, [messages]);

  // Alone in its conversation, or the conversation could not be loaded: the mail as before
  if (!messages || messages.length <= 1) return <>{children}</>;

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex flex-col" aria-label={`Conversation, ${messages.length} messages`}>
      {items.map((item, i) => {
        if (item.kind === "more") {
          return (
            <button
              key={`more-${i}`}
              type="button"
              onClick={() => setShowAll(true)}
              className="flex items-center gap-2 border-b border-border/50 px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground"
            >
              <ChevronsUpDown className="h-3.5 w-3.5" aria-hidden />
              {item.count} older messages
            </button>
          );
        }
        const m = item.message;
        const opened = m.message_id === message_id;
        const from = sender(m.from_email);
        const mine = !!mailbox && from.address.toLowerCase() === mailbox;
        const name = mine ? "me" : from.name || from.address;
        const initial = (from.name || from.address || "?").charAt(0).toUpperCase();
        const recipientList: string[] = Array.isArray(m.receipients) ? m.receipients : [];
        const recipients = recipientSummary(recipientList);
        return (
          <div key={m.message_id} ref={opened ? openedRef : undefined} className="border-b border-border/50">
            <button
              type="button"
              onClick={() => toggle(m.message_id)}
              aria-expanded={item.expanded}
              className={cn(
                "flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-muted/30",
                !item.expanded && "py-2",
              )}
            >
              <Avatar className="mt-0.5 h-8 w-8 shrink-0">
                {/* The account's own messages: its profile picture, when it has one */}
                {own.url && isFromAddress(m.from_email, own.email) && (
                  <AvatarImage src={own.url} alt="You" className="object-cover" />
                )}
                <AvatarFallback className={cn("text-xs font-semibold", getAvatarColor(from.name || from.address))}>{initial}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className={cn("truncate text-sm", !m.is_read ? "font-semibold text-foreground" : "font-medium text-foreground/90")}>
                    {name}
                    {!mine && isVerifiedSender(m.tags, canonicalSystemPath(m.folder) === "spam") && (
                      <VerifiedSenderTick from={m.from_email} className="ml-1 align-[-2px]" />
                    )}
                    {item.expanded && !mine && from.address !== from.name && (
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">&lt;{from.address}&gt;</span>
                    )}
                  </span>
                  <time className="shrink-0 text-xs text-muted-foreground" dateTime={when(m).toISOString()} title={when(m).format("LLLL")}>
                    {when(m).calendar(null, { sameElse: "MMM D, YYYY" })}
                  </time>
                </div>
                {/* contain: the line never widens the pane, however long it is */}
                <p
                  className="truncate text-xs text-muted-foreground [contain:inline-size]"
                  title={item.expanded && recipientList.length ? recipientList.join(", ") : undefined}
                >
                  {item.expanded ? (recipients ? `to ${recipients}` : "") : String(m.plain_text ?? "").replace(/\s+/g, " ").slice(0, 160)}
                </p>
              </div>
            </button>
            {item.expanded && (
              <div className="pb-2">
                {opened ? children : <MailBody key={m.message_id} folder={m.folder} message_id={m.message_id} redirectOnMissing={false} />}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
