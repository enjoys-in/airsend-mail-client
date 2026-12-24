import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pen, Eye, Clock, ChevronDown, Send, Loader2, Check } from "lucide-react";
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
import { useHtmlEditor, attachmentServerPath, isServerAttachmentId } from "./mail-editor/mail-editor";
import { AiPromptButton } from "./mail-editor/ai/ai-tools-menu";
import { formatShortcut } from "./mail-editor/toolbar-parts";
import { recordContacts } from "@/db/contacts";
import { toast } from "sonner";
import { AxiosError } from "axios";
import { useMultiTabStore } from "@/store/settings/multiTabSystem";
import { API } from "@/lib/api/handler";
import { cn } from "@/lib/utils";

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
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAMED_EMAIL_RE = /^.+<([^\s@]+@[^\s@]+\.[^\s@]+)>$/;

export const ComposeFooter: React.FC<ComposeFooterProps> = ({
  data,
  onDiscardDraft,
  onSendCustom,
  accountEmail: explicitAccountEmail,
  className,
}) => {
  const { getHTML, getPlainText, attachments, signatures, insertSignature, submitRef } = useHtmlEditor();
  const reduxAccount = useAppSelector((state) => state.accounts.currAccount);
  const accountEmail = explicitAccountEmail || reduxAccount?.email || "";
  const { focusedTab, closeTab } = useMultiTabStore();
  const footerRef = useRef<HTMLDivElement>(null);

  const [sending, setSending] = useState(false);
  const [signatureOpen, setSignatureOpen] = useState(false);

  const handleSend = useCallback(async () => {
    if (sending) return;
    setSending(true);
    try {
      const html = getHTML();
      const newObject = Object.assign(
        {},
        data,
        {
          html,
          subject: data.subject === "" ? "no subject" : data.subject,
        },
        {
          attachments: (attachments || [])
            // Only files the server has acknowledged: their id is the server's UUID
            .filter((att) => att.uploaded && isServerAttachmentId(att.id))
            .map(attachmentServerPath),
        },
        data.inReplyTo ? { inReplyTo: data.inReplyTo } : {},
        data.references ? { references: data.references } : {},
        data.thread_id ? { thread_id: data.thread_id } : {}
      );

      if (newObject.to.concat(newObject.cc, newObject.bcc).length === 0) {
        document.getElementById("to-input")?.focus();
        return toast.error("Please enter at least one recipient");
      }

      // Block send if any recipient is invalid
      const hasInvalid = [...data.to, ...data.cc, ...data.bcc].some((e) => !EMAIL_RE.test(e) && !NAMED_EMAIL_RE.test(e));
      if (hasInvalid) {
        return toast.error("Please fix invalid email addresses before sending");
      }

      // Custom onSend callback if provided by decoupled caller
      if (onSendCustom) {
        await onSendCustom(newObject);
        void recordContacts(accountEmail || newObject.from, [...newObject.to, ...newObject.cc, ...newObject.bcc]);
        if (onDiscardDraft) await onDiscardDraft();
        toast.success("Email sent successfully");
        closeTab(focusedTab);
        return;
      }

      const res = await API.sendMailOG({
        payload: newObject,
        settings: {},
      });

      if (!res.data?.success) {
        throw new Error(res.data?.message || "Failed to send email");
      }

      const obj = {
        from: newObject.from,
        to: newObject.to,
        cc: newObject.cc,
        bcc: newObject.bcc,
        subject: newObject.subject,
        html: newObject.html,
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
        priority: "normal",
        receipient: accountEmail,
        receipients: newObject.to,
        thread_id: res.data.result.thread_id,
        timestamp: new Date().toString(),
        plain_text: getPlainText(),
        uid: res.data.result.uid,
      };

      await airsendDB.addNestedItem("mails", res.data.result.message_id, obj as any);
      void recordContacts(accountEmail || newObject.from, [...newObject.to, ...newObject.cc, ...newObject.bcc]);
      if (onDiscardDraft) await onDiscardDraft();
      toast.success("Email sent successfully");
      closeTab(focusedTab);
    } catch (error: any) {
      if (error instanceof AxiosError && error.response?.data.message === "Validation Error") {
        error?.response?.data.result?.forEach((message: string) => {
          toast.error(message);
        });
        return;
      }
      toast.error(error.message || "An error occurred while sending");
    } finally {
      setSending(false);
    }
  }, [sending, getHTML, getPlainText, data, attachments, onSendCustom, accountEmail, onDiscardDraft, closeTab, focusedTab]);

  // Ctrl/Cmd+Enter in the message body (registered with the editor) …
  useEffect(() => {
    submitRef.current = () => void handleSend();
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
      void handleSend();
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

      {/* RIGHT: Signature & Send Split Button */}
      <div className="flex items-center gap-2">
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

        {/* Send Split Button */}
        <DropdownMenu>
          <div className="inline-flex shrink-0 items-center overflow-hidden rounded-xl shadow-xs border border-primary/20 bg-primary text-primary-foreground hover:bg-primary/90 transition-all">
            <Button
              type="button"
              variant="ghost"
              onClick={() => void handleSend()}
              disabled={sending}
              title={`Send (${formatShortcut("Mod-Enter")})`}
              className="inline-flex items-center justify-center gap-2 rounded-none text-xs sm:text-sm font-semibold h-8.5 px-3.5 bg-transparent text-primary-foreground hover:bg-black/10 dark:hover:bg-white/10 active:bg-black/15 disabled:opacity-60 transition-colors"
            >
              {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              <span>{sending ? "Sending..." : "Send Now"}</span>
            </Button>

            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                aria-label="More send options"
                disabled={sending}
                className="inline-flex items-center justify-center rounded-none h-8.5 px-2 border-l border-primary-foreground/20 bg-transparent text-primary-foreground hover:bg-black/10 dark:hover:bg-white/10 active:bg-black/15 transition-colors"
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
            <DropdownMenuItem
              className="flex items-center gap-2 text-xs py-2 cursor-pointer"
              onClick={() => toast.info("Schedule send coming soon")}
            >
              <Clock size={14} className="text-muted-foreground" />
              <span>Schedule Send...</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
};

export default ComposeFooter;
