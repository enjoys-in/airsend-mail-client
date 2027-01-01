import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pen, Eye, Clock, ChevronDown, Send, Loader2, Check, Undo2, AlertTriangle, ArrowUp, ArrowDown, ArrowUpDown, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { airsendDB } from "@/db";
import { useAppSelector } from "@/store/hooks";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ScheduleSendDialog } from "./ScheduleSendDialog";
import { describeWarning, sendWarnings, type SendWarning } from "@/lib/mail/editor/send-checks";
import { useHtmlEditor, isServerAttachmentId } from "./mail-editor/mail-editor";
import { AiPromptButton } from "./mail-editor/ai/ai-tools-menu";
import { formatShortcut } from "./mail-editor/toolbar-parts";
import { recordContacts } from "@/db/contacts";
import { toast } from "sonner";
import { AxiosError } from "axios";
import { useMultiTabStore } from "@/store/settings/multiTabSystem";
import { API } from "@/lib/api/handler";
import { cn } from "@/lib/utils";
import { refreshScheduledMails } from "@/lib/api/scheduled-mails";
import { useScheduledMails } from "@/hooks/use-scheduled-mails";
import { useFollowUps } from "@/hooks/use-mail-tools";
import { refreshFollowUps } from "@/lib/api/follow-ups";
import { TemplatesMenu } from "./TemplatesMenu";
import {
  AutoMessageFields,
  FOLLOW_UP_OFF,
  FollowUpTimePicker,
  choiceLabel,
  followUpSetting,
  type FollowUpValue,
} from "@/app/v2/(version-2)/u/follow-ups/_components/follow-up-fields";

export interface EmailData {
  from: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  html: string;
  attachments: any[];
  inReplyTo?: string;
  references?: string[];
  thread_id?: string;
}

export interface ComposeFooterProps {
  data: EmailData;
  onDiscardDraft?: () => Promise<void>;
  onSendCustom?: (payload: any) => Promise<void> | void;
  accountEmail?: string;
  className?: string;
  /** The priority, when the composer holds it (so its draft keeps it); otherwise the footer keeps its own. */
  priority?: MailPriority;
  onPriorityChange?: (priority: MailPriority) => void;
  /** Sets the composer's subject (a template with a subject, when the subject is empty). */
  onSubjectChange?: (subject: string) => void;
}

export type MailPriority = "high" | "normal" | "low";
const PRIORITY_LABEL: Record<MailPriority, string> = { high: "High priority", normal: "Normal priority", low: "Low priority" };

/** The API's limit on inline (cid:) images per message. */
const MAX_INLINE_IMAGES = 50;

/** Seconds a sent message is held so "Undo" can still stop it. */
const UNDO_SEND_SECONDS = 5;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAMED_EMAIL_RE = /^.+<([^\s@]+@[^\s@]+\.[^\s@]+)>$/;

export const ComposeFooter: React.FC<ComposeFooterProps> = ({
  data,
  onDiscardDraft,
  onSendCustom,
  accountEmail: explicitAccountEmail,
  className,
  priority: controlledPriority,
  onPriorityChange,
  onSubjectChange,
}) => {
  const { editor, getHTML, getSendContent, getPlainText, getBodyText, hasAiDrafts, pendingImageUploads, attachments, signatures, insertSignature, submitRef } = useHtmlEditor();
  const reduxAccount = useAppSelector((state) => state.accounts.currAccount);
  const orgDomains = useAppSelector((state) => state.accounts.domains);
  const accountEmail = explicitAccountEmail || reduxAccount?.email || "";
  const { focusedTab, closeTab } = useMultiTabStore();
  const footerRef = useRef<HTMLDivElement>(null);

  const [sending, setSending] = useState(false);
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [warnings, setWarnings] = useState<SendWarning[] | null>(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  /** Sent as X-Priority / Importance (the API writes them); recipients' apps show high and low. */
  const [ownPriority, setOwnPriority] = useState<MailPriority>("normal");
  const priority = controlledPriority ?? ownPriority;
  const setPriority = useCallback(
    (p: MailPriority) => (onPriorityChange ? onPriorityChange(p) : setOwnPriority(p)),
    [onPriorityChange]
  );
  // Hidden only when the API has no scheduled-mail routes (cached 404 probe, per account).
  const { available: scheduleSendAvailable } = useScheduledMails({ staleTime: 5 * 60_000 });
  // "Remind me if no reply": shown where the API has follow-ups (cached 404 probe, per account and mailbox)
  const { available: followUpsAvailable } = useFollowUps({ staleTime: 5 * 60_000 });
  const [followUp, setFollowUp] = useState<FollowUpValue>(FOLLOW_UP_OFF);
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const followUpOn = followUpsAvailable && !onSendCustom && followUp.choice.kind !== "off";
  /** settings.follow_up for a send at `scheduleAt` (null: none); a toast and undefined when it is not valid. */
  const followUpFor = useCallback(
    (scheduleAt?: Date): object | null | undefined => {
      if (!followUpOn) return null;
      try {
        return followUpSetting(followUp, scheduleAt);
      } catch (e) {
        toast.error((e as Error).message);
        setFollowUpOpen(true);
        return undefined;
      }
    },
    [followUpOn, followUp]
  );
  /** Send time chosen for the message waiting on the warnings dialog. */
  const [warnedSchedule, setWarnedSchedule] = useState<Date | null>(null);
  /** While a send is held for undo: when it goes out. */
  const [pendingUntil, setPendingUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const pendingRef = useRef<{ timer: ReturnType<typeof setTimeout>; toastId: string | number; deliver: () => void } | null>(null);

  /** The message as it will be sent; null (after a toast) when it cannot be sent. */
  const buildPayload = useCallback(() => {
    {
      // Images in the text go as inline (cid:) parts; a file is never also a normal attachment.
      const { html, inline } = getSendContent();
      if (inline.length > MAX_INLINE_IMAGES) {
        toast.error(`A message can carry at most ${MAX_INLINE_IMAGES} images in its text`);
        return null;
      }
      const inlineIds = new Set(inline.map((p) => p.file_id));
      const newObject = Object.assign(
        {},
        data,
        {
          html,
          subject: data.subject === "" ? "no subject" : data.subject,
        },
        {
          attachments: (attachments || [])
            // Only files the server has acknowledged: their id is the server's UUID (file_id)
            .filter((att) => att.uploaded && isServerAttachmentId(att.id) && !inlineIds.has(att.id.toLowerCase()))
            .map((att) => att.id),
        },
        inline.length ? { inline_attachments: inline } : {},
        data.inReplyTo ? { inReplyTo: data.inReplyTo } : {},
        data.references ? { references: data.references } : {},
        data.thread_id ? { thread_id: data.thread_id } : {},
        priority !== "normal" ? { priority } : {}
      );

      if (newObject.to.concat(newObject.cc, newObject.bcc).length === 0) {
        document.getElementById("to-input")?.focus();
        toast.error("Please enter at least one recipient");
        return null;
      }

      // Block send if any recipient is invalid
      const hasInvalid = [...data.to, ...data.cc, ...data.bcc].some((e) => !EMAIL_RE.test(e) && !NAMED_EMAIL_RE.test(e));
      if (hasInvalid) {
        toast.error("Please fix invalid email addresses before sending");
        return null;
      }
      // The local Sent copy keeps the in-app image addresses, so it still shows the images.
      return { payload: newObject, text: getPlainText(), localHtml: getHTML() };
    }
  }, [getHTML, getSendContent, getPlainText, data, attachments, priority]);

  /** Sends; `tabId` is the composer tab the writer pressed Send in (it closes afterwards). */
  const deliver = useCallback(async (newObject: NonNullable<ReturnType<typeof buildPayload>>["payload"], plainText: string, localHtml: string, tabId: number, scheduleAt?: Date, followUpSettings: object | null = null) => {
    setSending(true);
    try {

      // Custom onSend callback if provided by decoupled caller
      if (onSendCustom) {
        await onSendCustom(newObject);
        void recordContacts(accountEmail || newObject.from, [...newObject.to, ...newObject.cc, ...newObject.bcc]);
        if (onDiscardDraft) await onDiscardDraft();
        toast.success("Email sent successfully");
        closeTab(tabId);
        return;
      }

      const res = await API.sendMailOG({
        payload: newObject,
        // An ISO time with a zone schedules the send; nothing means now. A follow-up counts from the send time.
        settings: {
          ...(scheduleAt ? { is_scheduled: scheduleAt.toISOString() } : {}),
          ...(followUpSettings ? { follow_up: followUpSettings } : {}),
        },
      });

      if (!res.data?.success) {
        throw new Error(res.data?.message || "Failed to send email");
      }

      // Sent, but the reminder could not be set: say so, the mail is out
      const sentResult = res.data.result as { follow_up?: unknown; follow_up_error?: string };
      const followUpNote = followUpSettings && !sentResult?.follow_up_error ? { description: "You'll get a reminder if nobody replies." } : undefined;
      if (sentResult?.follow_up_error) {
        toast.warning(`Sent, but the reminder was not set: ${sentResult.follow_up_error}`, { duration: 8000 });
      } else if (followUpSettings && sentResult?.follow_up) {
        void refreshFollowUps();
      }

      if (scheduleAt) {
        // A scheduled mail is not in Sent until it has gone out: the server files that copy (and its
        // thread) after sending. It shows under Scheduled meanwhile.
        const at = new Date((res.data.result as { scheduled_at?: string }).scheduled_at ?? scheduleAt);
        void recordContacts(accountEmail || newObject.from, [...newObject.to, ...newObject.cc, ...newObject.bcc]);
        if (onDiscardDraft) await onDiscardDraft();
        void refreshScheduledMails();
        toast.success(`Scheduled for ${at.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`, followUpNote);
        closeTab(tabId);
        return;
      }

      const obj = {
        from: newObject.from,
        to: newObject.to,
        cc: newObject.cc,
        bcc: newObject.bcc,
        subject: newObject.subject,
        html: localHtml,
        attachments: newObject.attachments.length > 0,
        trackers_detected: 0,
        flags: ["\\Seen"],
        folder: "sent",
        from_email: newObject.from,
        has_attachments: false,
        id: Date.now(),
        is_forwarded: false,
        is_important: false,
        is_pinned: false,
        is_read: true,
        is_replied: false,
        is_starred: false,
        message_id: res.data.result.message_id,
        priority: (newObject as { priority?: MailPriority }).priority ?? "normal",
        receipient: accountEmail,
        receipients: newObject.to,
        thread_id: res.data.result.thread_id,
        timestamp: new Date().toString(),
        plain_text: plainText,
        uid: res.data.result.uid,
      };

      await airsendDB.addNestedItem("mails", res.data.result.message_id, obj as any);
      void recordContacts(accountEmail || newObject.from, [...newObject.to, ...newObject.cc, ...newObject.bcc]);
      if (onDiscardDraft) await onDiscardDraft();
      toast.success("Email sent successfully", followUpNote);
      closeTab(tabId);
    } catch (error: any) {
      if (error instanceof AxiosError && error.response?.data.message === "Validation Error") {
        error?.response?.data.result?.forEach((message: string) => {
          toast.error(message);
        });
        return;
      }
      // A refusal keeps the composer open with the message (e.g. the organization turned off automatic follow-ups)
      const refusal = error instanceof AxiosError ? (error.response?.data as { message?: string } | undefined)?.message : undefined;
      toast.error(refusal || error.message || "An error occurred while sending");
    } finally {
      setSending(false);
    }
  }, [onSendCustom, accountEmail, onDiscardDraft, closeTab]);

  const restoreEditing = useCallback(() => {
    editor?.setEditable(true);
    setPendingUntil(null);
  }, [editor]);

  const undoSend = useCallback(() => {
    const pending = pendingRef.current;
    if (!pending) return;
    clearTimeout(pending.timer);
    toast.dismiss(pending.toastId);
    pendingRef.current = null;
    restoreEditing();
    toast.info("Sending undone");
    editor?.commands.focus();
  }, [editor, restoreEditing]);

  /** Holds the message for a few seconds with an Undo, then sends it. */
  const holdAndSend = useCallback((scheduleAt?: Date) => {
    const built = buildPayload();
    if (!built) return;
    const followUpSettings = followUpFor(scheduleAt);
    if (followUpSettings === undefined) return;
    const tabId = focusedTab;
    editor?.setEditable(false);
    setPendingUntil(Date.now() + UNDO_SEND_SECONDS * 1000);
    setNow(Date.now());
    const go = () => {
      const pending = pendingRef.current;
      if (!pending) return;
      clearTimeout(pending.timer);
      toast.dismiss(pending.toastId);
      pendingRef.current = null;
      void deliver(built.payload, built.text, built.localHtml, tabId, scheduleAt, followUpSettings).finally(restoreEditing);
    };
    const toastId = toast(scheduleAt ? "Scheduling…" : "Sending…", {
      description: scheduleAt ? `The message is queued in ${UNDO_SEND_SECONDS} seconds.` : `Your message goes out in ${UNDO_SEND_SECONDS} seconds.`,
      duration: UNDO_SEND_SECONDS * 1000,
      action: { label: "Undo", onClick: () => undoSend() },
    });
    pendingRef.current = { timer: setTimeout(go, UNDO_SEND_SECONDS * 1000), toastId, deliver: go };
  }, [buildPayload, followUpFor, focusedTab, editor, deliver, restoreEditing, undoSend]);

  /** Send button / Ctrl+Enter: checks first, then the undo window. */
  const handleSend = useCallback((scheduleAt?: Date) => {
    if (sending || pendingRef.current) return;
    if (!buildPayload()) return;
    if (followUpFor(scheduleAt) === undefined) return;
    const found = sendWarnings({
      subject: data.subject,
      bodyText: getBodyText(),
      attachmentCount: attachments.filter((a) => a.uploaded).length,
      uploading: attachments.filter((a) => !a.uploaded).length + pendingImageUploads(),
      recipients: [...data.to, ...data.cc, ...data.bcc],
      from: data.from || accountEmail,
      internalDomains: orgDomains,
      hasUnreviewedAi: hasAiDrafts(),
    });
    if (found.length) {
      setWarnedSchedule(scheduleAt ?? null);
      setWarnings(found);
    } else holdAndSend(scheduleAt);
  }, [sending, buildPayload, followUpFor, data, getBodyText, attachments, pendingImageUploads, accountEmail, orgDomains, hasAiDrafts, holdAndSend]);

  // Closing the composer during the undo window still sends: the writer asked for it.
  useEffect(
    () => () => {
      pendingRef.current?.deliver();
    },
    []
  );

  // Countdown on the button while the send is held.
  useEffect(() => {
    if (!pendingUntil) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [pendingUntil]);
  const secondsLeft = pendingUntil ? Math.max(0, Math.ceil((pendingUntil - now) / 1000)) : 0;

  // Ctrl/Cmd+Enter in the message body (registered with the editor) …
  useEffect(() => {
    submitRef.current = () => handleSend();
    return () => {
      submitRef.current = null;
    };
  }, [submitRef, handleSend]);

  // … and in this composer's other fields (recipients, subject). Other open composers are left alone.
  useEffect(() => {
    const root = footerRef.current?.closest("[data-composer-root]");
    if (!root) return;
    const onKeyDown = (e: Event) => {
      const ev = e as KeyboardEvent;
      if (!(ev.ctrlKey || ev.metaKey) || ev.key !== "Enter" || ev.defaultPrevented) return;
      if ((ev.target as HTMLElement | null)?.closest(".ProseMirror")) return;
      ev.preventDefault();
      handleSend();
    };
    root.addEventListener("keydown", onKeyDown);
    return () => root.removeEventListener("keydown", onKeyDown);
  }, [handleSend]);

  return (
    <div
      ref={footerRef}
      className={cn(
        "sticky bottom-0 z-10 mt-2 w-full rounded-xl border border-border/80 bg-card/70 px-3 py-2 flex items-center justify-between gap-2 shrink-0 shadow-xs backdrop-blur-md transition-all select-none",
        className
      )}
    >
      {/* LEFT: AI Button */}
      <div className="flex items-center gap-2">
        <AiPromptButton />
      </div>

      {/* RIGHT: Templates, Follow-up, Signature & Send Split Button */}
      <div className="flex items-center gap-2">
        <TemplatesMenu firstRecipient={data.to[0]} subject={data.subject} onSubjectChange={onSubjectChange} />

        {followUpsAvailable && !onSendCustom && (
          <Popover open={followUpOpen} onOpenChange={setFollowUpOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title={followUpOn ? `Remind me if no reply: ${choiceLabel(followUp.choice)}` : "Remind me if no reply"}
                aria-label="Remind me if no reply"
                className={cn(
                  "h-8.5 w-8.5 rounded-lg hover:bg-muted/70 transition-colors",
                  followUpOn ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <BellRing size={15} />
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="end" className="w-80 space-y-3 p-3 rounded-xl shadow-lg border border-border bg-popover">
              <div className="space-y-0.5">
                <h4 className="text-xs font-semibold text-foreground">Remind me if no reply</h4>
                <p className="text-[11px] text-muted-foreground">
                  If nobody replies in time, you get a reminder. A scheduled mail counts from when it goes out.
                </p>
              </div>
              <FollowUpTimePicker choice={followUp.choice} onChange={(choice) => setFollowUp((v) => ({ ...v, choice }))} />
              <AutoMessageFields
                value={followUp}
                disabled={followUp.choice.kind === "off"}
                onChange={(next) => setFollowUp((v) => ({ ...v, ...next }))}
              />
            </PopoverContent>
          </Popover>
        )}

        <Popover open={signatureOpen} onOpenChange={setSignatureOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Insert signature"
              aria-label="Insert signature"
              className="h-8.5 w-8.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors"
            >
              <Pen size={15} />
            </Button>
          </PopoverTrigger>

          <PopoverContent side="top" align="end" className="w-64 p-2.5 rounded-xl shadow-lg border border-border bg-popover">
            <div className="flex items-center justify-between mb-2 px-1">
              <h4 className="text-xs font-semibold text-foreground">Signatures</h4>
              <span className="text-[10px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">{signatures.length}</span>
            </div>

            {signatures.length > 0 ? (
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {signatures.map((signature) => (
                  <button
                    key={signature.key}
                    type="button"
                    onClick={() => {
                      insertSignature(signature.html);
                      setSignatureOpen(false);
                    }}
                    className="flex w-full items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-border/60 text-left hover:bg-muted/70 hover:border-border cursor-pointer text-xs transition-colors"
                  >
                    <span className="truncate font-medium text-foreground">{signature.name}</span>
                    {signature.isDefault && (
                      <span className="flex shrink-0 items-center gap-0.5 text-[10px] text-muted-foreground">
                        <Check className="h-3 w-3" /> default
                      </span>
                    )}
                  </button>
                ))}
                <p className="px-1 pt-1 text-[10px] text-muted-foreground">Goes above the quoted text and replaces the current signature.</p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground text-center py-3">No signatures for {accountEmail || "this account"}</p>
            )}
          </PopoverContent>
        </Popover>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title={priority === "normal" ? "Priority" : PRIORITY_LABEL[priority]}
              aria-label={`Priority: ${PRIORITY_LABEL[priority]}`}
              className={cn(
                "h-8.5 w-8.5 rounded-lg hover:bg-muted/70 transition-colors",
                priority === "high"
                  ? "text-red-600 dark:text-red-400 bg-red-500/10"
                  : priority === "low"
                    ? "text-sky-600 dark:text-sky-400 bg-sky-500/10"
                    : "text-muted-foreground hover:text-foreground"
              )}
            >
              {priority === "high" ? <ArrowUp size={15} strokeWidth={2.5} /> : priority === "low" ? <ArrowDown size={15} strokeWidth={2.5} /> : <ArrowUpDown size={15} />}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="end" className="w-44 rounded-xl shadow-lg border-border">
            {(["high", "normal", "low"] as const).map((p) => (
              <DropdownMenuItem key={p} className="flex items-center gap-2 text-xs py-2 cursor-pointer" onClick={() => setPriority(p)}>
                {p === "high" ? (
                  <ArrowUp size={14} className="text-red-600 dark:text-red-400" />
                ) : p === "low" ? (
                  <ArrowDown size={14} className="text-sky-600 dark:text-sky-400" />
                ) : (
                  <ArrowUpDown size={14} className="text-muted-foreground" />
                )}
                <span className="flex-1">{PRIORITY_LABEL[p]}</span>
                {priority === p && <Check size={13} className="text-muted-foreground" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Send Split Button */}
        <DropdownMenu>
          <div className="inline-flex shrink-0 items-center overflow-hidden rounded-xl shadow-xs border border-primary/20 bg-primary text-primary-foreground hover:bg-primary/90 transition-all">
            {pendingUntil ? (
              <Button
                type="button"
                variant="ghost"
                onClick={undoSend}
                title="Stop this message from going out"
                className="inline-flex items-center justify-center gap-2 rounded-none text-xs sm:text-sm font-semibold h-8.5 px-3.5 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground active:bg-primary-foreground/20 transition-colors"
              >
                <Undo2 size={14} />
                <span>Undo · {secondsLeft}s</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                onClick={() => handleSend()}
                disabled={sending}
                title={`Send (${formatShortcut("Mod-Enter")})`}
                className="inline-flex items-center justify-center gap-2 rounded-none text-xs sm:text-sm font-semibold h-8.5 px-3.5 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground active:bg-primary-foreground/20 disabled:opacity-60 transition-colors"
              >
                {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                <span>{sending ? "Sending..." : "Send Now"}</span>
              </Button>
            )}

            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                aria-label="More send options"
                disabled={sending || !!pendingUntil}
                className="inline-flex items-center justify-center rounded-none h-8.5 px-2 border-l border-primary-foreground/20 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground active:bg-primary-foreground/20 transition-colors"
              >
                <ChevronDown size={14} />
              </Button>
            </DropdownMenuTrigger>
          </div>

          <DropdownMenuContent align="end" className="w-52 rounded-xl shadow-lg border-border">
            <DropdownMenuItem
              className="flex items-center gap-2 text-xs py-2 cursor-pointer"
              onClick={() => toast.info("Email preview available in full-screen view")}
            >
              <Eye size={14} className="text-muted-foreground" />
              <span>Preview Email</span>
            </DropdownMenuItem>
            {scheduleSendAvailable && (
              <DropdownMenuItem
                className="flex items-center gap-2 text-xs py-2 cursor-pointer"
                disabled={!!onSendCustom}
                onClick={() => setScheduleOpen(true)}
              >
                <Clock size={14} className="text-muted-foreground" />
                <span>Schedule send…</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {scheduleSendAvailable && <ScheduleSendDialog open={scheduleOpen} onOpenChange={setScheduleOpen} onSchedule={(when) => handleSend(when)} />}

      <AlertDialog open={!!warnings} onOpenChange={(open) => !open && setWarnings(null)}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Send this message?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {(warnings ?? []).map((w) => (
                  <li key={w.kind}>{describeWarning(w)}</li>
                ))}
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setTimeout(() => editor?.commands.focus(), 0)}>Go back</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setWarnings(null);
                holdAndSend(warnedSchedule ?? undefined);
              }}
            >
              Send anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ComposeFooter;
