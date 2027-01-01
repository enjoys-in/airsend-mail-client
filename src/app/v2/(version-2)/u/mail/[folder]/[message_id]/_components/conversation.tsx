"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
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
import { DomainFavicon, getAvatarColor } from "../../_components/DomainFavicon";
import { SpamSenderAvatar } from "../../_components/SpamSenderAvatar";
import { useSettingsStore } from "@/store/settings";
import { runMailAction } from "@/lib/mail/mail-actions";
import { isSpamFolder } from "@/lib/mail/spam-reason";
import { VerifiedSenderTick } from "../../_components/VerifiedSenderTick";
import { isVerifiedSender } from "@/lib/mail/mail-categories";
import { canonicalMailboxPath, canonicalSystemPath } from "@/lib/mail/mailbox-aliases";
import MailBody from "./decoding-component";
import { RecipientLine } from "./recipient-line";
import { useConversationStore } from "./conversation-store";
import { MessageToolbar } from "./message-toolbar";
import { MessageDetails } from "./message-details";
import { SpamBanner } from "./spam-banner";

/** "Name <address>" or a bare address: the name to show, and the address. */
function sender(from: string | null | undefined): { name: string; address: string } {
  const value = String(from ?? "").trim();
  const match = value.match(/^"?(.*?)"?\s*<([^>]+)>$/);
  if (match) return { name: match[1].trim() || match[2], address: match[2].trim() };
  return { name: value, address: value };
}

const when = (m: GetAllMailsPayload) => moment(m.timestamp || m.created_at);

/** A folder path as one mailbox: Trash/Deleted, Spam/Junk and Sent/Sent Items are the same. */
const sameFolder = (a: string | null | undefined, b: string | null | undefined) =>
  (canonicalMailboxPath(a || "") || "").toLowerCase() === (canonicalMailboxPath(b || "") || "").toLowerCase();

/**
 * The opened mail with the rest of its conversation (GET /mail-thread/:id), oldest first: your replies (Sent) in
 * between, the opened and unread mails expanded, the others one line each that opens on a click. Each body loads on
 * its own (lib/mail/load-raw-mail, cached). A mail alone in its conversation is shown as before (`children`).
 * Each message has its own toolbar (MessageToolbar): its actions act on it alone, in its own folder; one deleted or
 * moved leaves the view, which stays open while the conversation has a message in the folder on screen.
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
  // The sender's logo (BIMI, else the site's icon) when the setting is on, as in the list; else initials
  const showFavicon = useSettingsStore((s) => s.settings?.email_privacy?.show_sender_favicon ?? false);
  const router = useRouter();
  // The folder on screen (the list this conversation was opened from)
  const screenFolder = String(useParams()?.folder ?? "");
  const setSelectedMail = useMailStore((s) => s.setSelectedMail);
  const loadConversation = useConversationStore((s) => s.load);
  const removeMessages = useConversationStore((s) => s.remove);
  const patchMessages = useConversationStore((s) => s.patch);
  const messages = useConversationStore((s) => (s.openedId === message_id ? s.messages : null));
  const reloadKey = useConversationStore((s) => s.reloadKey);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const openedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Loaded again (reloadKey) after an action on the whole conversation: what is open stays open
    const again = useConversationStore.getState().openedId === message_id && !!useConversationStore.getState().messages;
    if (!again) {
      loadConversation(message_id, null);
      setShowAll(false);
    }
    API.getMailThread(message_id, mailbox || null)
      .then(({ data }) => {
        if (cancelled || !data?.success) return;
        const list = (data.result?.messages ?? []) as GetAllMailsPayload[];
        loadConversation(message_id, list);
        if (!again) setExpanded(initiallyExpanded(list, message_id));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [message_id, mailbox, reloadKey, loadConversation]);

  /**
   * One message deleted or moved out of its folder: it leaves the view. When it was the opened one, the newest
   * message left in the folder on screen opens in its place; with none left there, back to the list.
   */
  const onRemoved = useCallback(
    (gone: GetAllMailsPayload) => {
      const remaining = (useConversationStore.getState().messages ?? []).filter((m) => m.message_id !== gone.message_id);
      removeMessages([gone.message_id]);
      if (gone.message_id !== message_id) return;
      const here = remaining.filter((m) => sameFolder(m.folder, screenFolder));
      const next = here[here.length - 1];
      if (!next) {
        setSelectedMail(null as any);
        router.push(`/v2/u/mail/${screenFolder}`);
        return;
      }
      setSelectedMail(next as any);
      router.replace(`/v2/u/mail/${screenFolder}/${encodeURIComponent(next.message_id)}`);
    },
    [message_id, screenFolder, removeMessages, setSelectedMail, router],
  );
  /** The spam banner's "Move to Inbox": this message alone, out of Spam (as its own menu's "not spam") */
  const moveToInbox = useCallback(
    async (m: GetAllMailsPayload) => {
      const outcome = await runMailAction(
        { action: "unspam", confirmed: true, message_id: [m.message_id], whole_thread: false },
        canonicalMailboxPath(m.folder || "spam"),
        { navigate: router.push, mails: [m], onMoved: () => onRemoved(m) },
      );
      if (outcome === "done") onRemoved(m);
    },
    [router, onRemoved],
  );
  const onChanged = useCallback(
    (m: GetAllMailsPayload, changes: Partial<GetAllMailsPayload>) => patchMessages([m.message_id], changes),
    [patchMessages],
  );

  const items = useMemo(() => (messages ? conversationLayout(messages, expanded, showAll) : []), [messages, expanded, showAll]);

  // The opened mail in view once its conversation loads (in a long one it is near the end); not again when one of
  // its messages is acted on
  const scrolledFor = useRef<string | null>(null);
  useEffect(() => {
    if (!messages || messages.length <= 1 || scrolledFor.current === message_id) return;
    scrolledFor.current = message_id;
    openedRef.current?.scrollIntoView({ block: "start" });
  }, [messages, message_id]);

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
        // "to me" when the mail came to this mailbox; your own mail (and mail to others) names its recipients
        const toMe = !mine && (recipientList.length === 0 || recipientList.some((r) => sender(r).address.toLowerCase() === mailbox));
        const isSpam = isSpamFolder(m.folder);
        return (
          <div key={m.message_id} ref={opened ? openedRef : undefined} className="border-b border-border/50">
            <div className="group/msg flex items-start hover:bg-muted/30">
            {/* The row opens and closes the message (a div, as it holds the details chevron, itself a button) */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => toggle(m.message_id)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
                e.preventDefault();
                toggle(m.message_id);
              }}
              aria-expanded={item.expanded}
              aria-label={`${name}, ${when(m).format("LLL")}`}
              className={cn(
                "cursor-pointer",
                "flex min-w-0 flex-1 items-start gap-3 py-2.5 pl-4 pr-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                !item.expanded && "py-2",
              )}
            >
              {/* Mail in Spam: the warning avatar, never the sender's logo */}
              {!mine && isSpam ? (
                <SpamSenderAvatar className="mt-0.5 h-8 w-8" />
              ) : !mine && showFavicon ? (
                <DomainFavicon
                  email={from.address}
                  initials={initial}
                  colorClass={getAvatarColor(from.name || from.address)}
                  isSpam={isSpam}
                  className="mt-0.5 h-8 w-8 shrink-0"
                />
              ) : (
                <Avatar className="mt-0.5 h-8 w-8 shrink-0">
                  {/* The account's own messages: its profile picture, when it has one */}
                  {own.url && isFromAddress(m.from_email, own.email) && (
                    <AvatarImage src={own.url} alt="You" className="object-cover" />
                  )}
                  <AvatarFallback className={cn("text-xs font-semibold", getAvatarColor(from.name || from.address))}>{initial}</AvatarFallback>
                </Avatar>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span
                    className={cn("truncate text-sm", !m.is_read ? "font-semibold text-foreground" : "font-medium text-foreground/90")}
                    // "me": your address on hover
                    title={mine ? from.address : undefined}
                  >
                    {name}
                    {!mine && isVerifiedSender(m.tags, isSpam) && (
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
                {/* Who it went to, then this message's own details under its own chevron ("to me ▾",
                    "to: a, b, c +N more ▾"); min-w-0 down the row truncates a long list instead of widening the pane
                    (inline-size containment here squeezed the names to nothing, leaving only "+N more") */}
                <div className="flex min-w-0 items-center gap-1">
                  {toMe ? (
                    <span className="shrink-0 text-xs text-muted-foreground">to me</span>
                  ) : (
                    <RecipientLine recipients={recipientList} prefix="to:" className="min-w-0 text-xs text-muted-foreground" />
                  )}
                  <MessageDetails
                    messageId={m.message_id}
                    from={m.from_email}
                    to={recipientList}
                    subject={m.subject}
                    date={m.timestamp || m.created_at}
                    inSent={mine || canonicalSystemPath(m.folder) === "sent"}
                  />
                </div>
              </div>
            </div>
            {/* This message's own actions: on it alone, in its own folder */}
            <MessageToolbar
              message={m}
              senderName={name}
              onRemoved={onRemoved}
              onChanged={onChanged}
              // Always shown (reply, reply all, forward, star, important, then ⋮): the same on every row, so the dates line up
              className={cn("pr-2", item.expanded ? "pt-2" : "pt-1.5")}
            />
            </div>
            {item.expanded && (
              <div className="pb-2">
                {isSpam && !mine && (
                  <SpamBanner
                    from={m.from_email}
                    folder={m.folder}
                    spamInfo={m.spam_info}
                    onMoveToInbox={() => moveToInbox(m)}
                    className="mb-2 ml-4 mr-4 md:ml-[3.75rem]"
                  />
                )}
                {opened ? children : <MailBody key={m.message_id} folder={m.folder} message_id={m.message_id} redirectOnMissing={false} />}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
