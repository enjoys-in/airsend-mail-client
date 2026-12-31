"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import PostalMime from "postal-mime";
import { toast } from "sonner";
import { AlertTriangle, CalendarClock, Clock, Loader2, MoreHorizontal, RefreshCw, Send, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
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
import { cn } from "@/lib/utils";
import { useScheduledMails } from "@/hooks/use-scheduled-mails";
import {
  cancelScheduledMail,
  refreshScheduledMails,
  rescheduleMail,
  scheduledCancelKeepsAttachments,
  type KeptInlineImage,
  type ScheduledMail,
} from "@/lib/api/scheduled-mails";
import { attachmentPreviewUrl } from "@/app/v2/(version-2)/u/compose/_components/mail-editor/use-attachments";
import { loadRawMail } from "@/lib/mail/load-raw-mail";
import { useMultiTabStore } from "@/store/settings/multiTabSystem";
import { ScheduleSendDialog } from "@/app/v2/(version-2)/u/compose/_components/ScheduleSendDialog";
import { MobileMailSidebar } from "@/app/v2/(version-2)/_components/mail/MobileMailSidebar";
import { MobileComposeButton } from "@/app/v2/(version-2)/_components/mail/composeMail";

const STATUS: Record<ScheduledMail["status"], { label: string; className: string }> = {
  scheduled: { label: "Scheduled", className: "bg-primary/10 text-primary border-primary/20" },
  sending: { label: "Sending", className: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25" },
  failed: { label: "Failed", className: "bg-destructive/10 text-destructive border-destructive/25" },
};

const when = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const sameDay = d.toDateString() === new Date().toDateString();
  return d.toLocaleString(undefined, sameDay ? { hour: "numeric", minute: "2-digit" } : { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
};

const display = (raw: string) => raw.replace(/\s*<[^>]+>\s*$/, "").replace(/^"|"$/g, "").trim() || raw;

/**
 * The draft's images as the composer shows them: each <img src="cid:…"> of a kept inline image points at its upload
 * again (the in-app preview address, with its file id), so sending the draft sends it inline as before.
 */
function showInlineImages(html: string, inline: KeptInlineImage[]): string {
  if (!inline.length || typeof DOMParser === "undefined") return html;
  const byCid = new Map(inline.map((i) => [i.cid.toLowerCase(), i]));
  const doc = new DOMParser().parseFromString(html, "text/html");
  let changed = false;
  doc.querySelectorAll("img[src]").forEach((img) => {
    const src = img.getAttribute("src") ?? "";
    if (!/^cid:/i.test(src)) return;
    const hit = byCid.get(src.slice(4).replace(/^<|>$/g, "").toLowerCase());
    if (!hit) return;
    img.setAttribute("src", attachmentPreviewUrl(hit.file_id));
    img.setAttribute("data-file-id", hit.file_id.toLowerCase());
    changed = true;
  });
  return changed ? doc.body.innerHTML : html;
}

/** Body of the draft a cancelled mail went back to, as HTML for the composer. */
async function draftBody(messageId: string, inline: KeptInlineImage[] = []): Promise<string> {
  const parsed = await PostalMime.parse(await loadRawMail(messageId));
  if (parsed.html) return showInlineImages(parsed.html, inline);
  const text = (parsed.text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return text ? `<p>${text.split(/\r?\n/).join("<br>")}</p>` : "";
}

export function ScheduledMailsView() {
  const router = useRouter();
  const { available, items, isLoading, error, isRevalidating, revalidate, mutate } = useScheduledMails({ refreshInterval: 30_000 });
  const createTabWithData = useMultiTabStore((s) => s.createTabWithData);
  const [busy, setBusy] = useState<string | null>(null);
  const [rescheduling, setRescheduling] = useState<ScheduledMail | null>(null);
  const [cancelling, setCancelling] = useState<ScheduledMail | null>(null);

  // No scheduled send here (turned off, or an API without it): the view does not exist.
  React.useEffect(() => {
    if (!isLoading && !available) router.replace("/v2/u/mail/inbox");
  }, [available, isLoading, router]);

  const drop = (id: string) => mutate((cur) => (cur ? { ...cur, items: cur.items.filter((m) => m.message_id !== id) } : cur));

  const sendNow = async (m: ScheduledMail) => {
    setBusy(m.message_id);
    try {
      await rescheduleMail(m.message_id, null);
      await drop(m.message_id);
      toast.success("Sending now");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
      void refreshScheduledMails();
    }
  };

  const reschedule = async (m: ScheduledMail, at: Date) => {
    setBusy(m.message_id);
    try {
      const item = await rescheduleMail(m.message_id, at);
      await mutate((cur) =>
        cur
          ? {
              ...cur,
              items: cur.items
                .map((x) => (x.message_id === m.message_id ? (item ?? { ...x, scheduled_at: at.toISOString() }) : x))
                .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)),
            }
          : cur
      );
      toast.success(`Rescheduled for ${at.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
      void refreshScheduledMails();
    }
  };

  const cancel = async (m: ScheduledMail) => {
    setBusy(m.message_id);
    try {
      const draft = await cancelScheduledMail(m.message_id);
      await drop(m.message_id);
      let body: string | null = null;
      try {
        body = await draftBody(draft.message_id, draft.inline_attachments);
      } catch {
        body = null;
      }
      if (body === null) {
        // Opening it empty would save an empty draft over it.
        toast.success("Cancelled. The message is back in Drafts.");
        return;
      }
      createTabWithData(m.subject || "Draft", {
        to: m.to,
        cc: m.cc,
        bcc: m.bcc,
        subject: m.subject,
        body,
        from: m.from ? [m.from] : undefined,
        draftMessageId: draft.message_id,
        attachments: draft.attachments,
        priority: draft.priority,
      });
      // An older API keeps no attachments: say so, they must be added again
      if (draft.kept) toast.success("Cancelled and reopened as a draft.");
      else toast.warning("Cancelled and reopened as a draft. Attachments were not kept: add them again before sending.", { duration: 8000 });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
      void refreshScheduledMails();
    }
  };

  if (!available && !isLoading) return null;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <MobileMailSidebar />
          <CalendarClock className="h-4 w-4 text-muted-foreground" />
          <h1 className="text-sm font-semibold">Scheduled</h1>
          {items.length > 0 && <span className="text-xs text-muted-foreground">{items.length}</span>}
        </div>
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => void revalidate()} disabled={isRevalidating}>
          <RefreshCw className={cn("h-3.5 w-3.5", isRevalidating && "animate-spin")} /> Refresh
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : error && items.length === 0 ? (
          <div className="space-y-2 p-8 text-center text-sm text-muted-foreground">
            <p>{error instanceof Error ? error.message : "Could not load scheduled mail"}</p>
            <Button variant="outline" size="sm" onClick={() => void revalidate()}>
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-12 text-center text-sm text-muted-foreground">
            <Clock className="h-8 w-8 opacity-40" />
            <p>No scheduled mail. Use “Schedule send” in the composer&apos;s send menu.</p>
          </div>
        ) : (
          <ul className="divide-y">
            {items.map((m) => {
              const status = STATUS[m.status] ?? STATUS.scheduled;
              const recipients = [...m.to, ...m.cc, ...m.bcc];
              const isBusy = busy === m.message_id;
              return (
                <li key={m.message_id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">
                        To: {recipients.length ? recipients.slice(0, 3).map(display).join(", ") : "(no recipients)"}
                        {recipients.length > 3 && <span className="text-muted-foreground"> +{recipients.length - 3}</span>}
                      </span>
                      <Badge variant="outline" className={cn("h-5 shrink-0 px-1.5 text-[10px] font-medium", status.className)}>
                        {m.status === "failed" && <AlertTriangle className="mr-1 h-3 w-3" />}
                        {status.label}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{m.subject || "(no subject)"}</p>
                  </div>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground" title={new Date(m.scheduled_at).toString()}>
                    {when(m.scheduled_at)}
                  </span>
                  {isBusy ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                  ) : m.status === "sending" ? (
                    <span className="w-8 shrink-0" />
                  ) : (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Scheduled mail actions">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        {m.status === "scheduled" && (
                          <>
                            <DropdownMenuItem className="gap-2 text-xs" onClick={() => void sendNow(m)}>
                              <Send className="h-3.5 w-3.5" /> Send now
                            </DropdownMenuItem>
                            <DropdownMenuItem className="gap-2 text-xs" onClick={() => setRescheduling(m)}>
                              <CalendarClock className="h-3.5 w-3.5" /> Reschedule…
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                          </>
                        )}
                        <DropdownMenuItem className="gap-2 text-xs" onClick={() => setCancelling(m)}>
                          <Undo2 className="h-3.5 w-3.5" /> Cancel and edit
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ScheduleSendDialog
        open={!!rescheduling}
        onOpenChange={(open) => !open && setRescheduling(null)}
        onSchedule={(at) => {
          const m = rescheduling;
          setRescheduling(null);
          if (m) void reschedule(m, at);
        }}
      />

      <AlertDialog open={!!cancelling} onOpenChange={(open) => !open && setCancelling(null)}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Cancel this scheduled mail?</AlertDialogTitle>
            <AlertDialogDescription>
              It won&apos;t be sent. It goes back to Drafts and opens in the composer
              {scheduledCancelKeepsAttachments() === false ? (
                <>
                  . <strong>Attachments are not kept</strong>: add them again before you send it.
                </>
              ) : (
                ", with its attachments and images."
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it scheduled</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const m = cancelling;
                setCancelling(null);
                if (m) void cancel(m);
              }}
            >
              Cancel and edit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <MobileComposeButton />
    </div>
  );
}
