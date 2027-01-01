"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, BellOff, BellRing, CalendarClock, ExternalLink, Loader2, MessageSquareReply, MoreHorizontal, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { useFollowUps } from "@/hooks/use-mail-tools";
import {
  autoMessageHtml,
  autoMessageText,
  followUpTime,
  refreshFollowUps,
  removeFollowUp,
  updateFollowUp,
  type FollowUpStatus,
  type FollowUpView,
} from "@/lib/api/follow-ups";
import { MobileMailSidebar } from "@/app/v2/(version-2)/_components/mail/MobileMailSidebar";
import { MobileComposeButton } from "@/app/v2/(version-2)/_components/mail/composeMail";
import { FollowUpDialog, followUpWhen, toLocalInput } from "./follow-up-fields";

const STATUS: Record<FollowUpStatus, { label: string; className: string }> = {
  waiting: { label: "Waiting", className: "bg-primary/10 text-primary border-primary/20" },
  due: { label: "No reply yet", className: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25" },
  sending: { label: "Sending follow-up", className: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25" },
  failed: { label: "Failed", className: "bg-destructive/10 text-destructive border-destructive/25" },
  replied: { label: "Replied", className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25" },
  auto_sent: { label: "Follow-up sent", className: "bg-muted text-muted-foreground border-border" },
};

const display = (raw: string) => raw.replace(/\s*<[^>]+>\s*$/, "").replace(/^"|"$/g, "").trim() || raw;

/** What the row's time says. */
function timeText(f: FollowUpView): string {
  if (f.status === "replied" && f.replied_at) return `Replied ${followUpTime(f.replied_at)}`;
  if (f.status === "auto_sent") return `Sent ${followUpTime(f.remind_at)}`;
  if (f.status === "due") return `Since ${followUpTime(f.remind_at)}`;
  return followUpTime(f.remind_at);
}

const editable = (f: FollowUpView) => f.status === "waiting" || f.status === "due" || f.status === "failed";

export function FollowUpsView() {
  const router = useRouter();
  const { available, active, done, isLoading, error, isRevalidating, revalidate, mutate } = useFollowUps({ refreshInterval: 60_000 });
  const [tab, setTab] = useState<"waiting" | "done">("waiting");
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ item: FollowUpView; focus: "time" | "message" } | null>(null);
  const [stopping, setStopping] = useState<FollowUpView | null>(null);

  // No follow-ups on this API: the view does not exist
  React.useEffect(() => {
    if (!isLoading && !available) router.replace("/v2/u/mail/inbox");
  }, [available, isLoading, router]);

  const items = tab === "waiting" ? active : done;

  const replaceItem = (next: FollowUpView) =>
    mutate((cur) => (cur ? { ...cur, active: cur.active.map((x) => (x.id === next.id ? next : x)).sort((a, b) => a.remind_at.localeCompare(b.remind_at)) } : cur));

  const stop = async (f: FollowUpView) => {
    setBusy(f.id);
    try {
      await removeFollowUp(f.id);
      await mutate((cur) => (cur ? { ...cur, active: cur.active.filter((x) => x.id !== f.id), done: cur.done.filter((x) => x.id !== f.id) } : cur));
      toast.success(editable(f) || f.status === "sending" ? "Stopped following up" : "Removed from the list");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
      void refreshFollowUps();
    }
  };

  const removeMessage = async (f: FollowUpView) => {
    setBusy(f.id);
    try {
      await replaceItem(await updateFollowUp(f.id, { auto_message: "" }));
      toast.success("Follow-up message removed. You'll get a reminder only.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
      void refreshFollowUps();
    }
  };

  const openMail = (f: FollowUpView) => router.push(`/v2/u/mail/sent/${encodeURIComponent(f.message_id)}`);

  if (!available && !isLoading) return null;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <MobileMailSidebar />
          <BellRing className="h-4 w-4 text-muted-foreground" />
          <h1 className="text-sm font-semibold">Follow-ups</h1>
        </div>
        <div className="flex items-center gap-2">
          <Tabs value={tab} onValueChange={(v) => setTab(v as "waiting" | "done")}>
            <TabsList className="h-8">
              <TabsTrigger value="waiting" className="h-6 px-3 text-xs">
                Waiting{active.length > 0 && <span className="ml-1 text-muted-foreground">{active.length}</span>}
              </TabsTrigger>
              <TabsTrigger value="done" className="h-6 px-3 text-xs">
                Done
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => void revalidate()} disabled={isRevalidating}>
            <RefreshCw className={cn("h-3.5 w-3.5", isRevalidating && "animate-spin")} /> <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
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
            <p>{error instanceof Error ? error.message : "Could not load follow-ups"}</p>
            <Button variant="outline" size="sm" onClick={() => void revalidate()}>
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-12 text-center text-sm text-muted-foreground">
            <BellRing className="h-8 w-8 opacity-40" />
            {tab === "waiting" ? (
              <p>Nothing is waiting for a reply. Use “Remind me if no reply” when you write a mail, or on a mail in Sent.</p>
            ) : (
              <p>Mail that got a reply, or whose follow-up was sent, shows here.</p>
            )}
          </div>
        ) : (
          <ul className="divide-y">
            {items.map((f) => {
              const status = STATUS[f.status] ?? STATUS.waiting;
              const recipients = [...f.to, ...f.cc];
              const isBusy = busy === f.id;
              return (
                <li key={f.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40">
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => openMail(f)}>
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">
                        To: {recipients.length ? recipients.slice(0, 3).map(display).join(", ") : "(no recipients)"}
                        {recipients.length > 3 && <span className="text-muted-foreground"> +{recipients.length - 3}</span>}
                      </span>
                      <Badge variant="outline" className={cn("h-5 shrink-0 px-1.5 text-[10px] font-medium", status.className)}>
                        {f.status === "failed" && <AlertTriangle className="mr-1 h-3 w-3" />}
                        {status.label}
                      </Badge>
                      {f.auto_message && (
                        <span className="flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground" title="A follow-up is sent if nobody replies">
                          <MessageSquareReply className="h-3 w-3" /> <span className="hidden sm:inline">Auto follow-up</span>
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{f.subject || "(no subject)"}</p>
                    {f.status === "failed" && f.error && <p className="truncate text-xs text-destructive">{f.error}</p>}
                  </button>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground" title={new Date(f.remind_at).toString()}>
                    {timeText(f)}
                  </span>
                  {isBusy ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                  ) : (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Follow-up actions">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52">
                        <DropdownMenuItem className="gap-2 text-xs" onClick={() => openMail(f)}>
                          <ExternalLink className="h-3.5 w-3.5" /> Open mail
                        </DropdownMenuItem>
                        {editable(f) && (
                          <>
                            <DropdownMenuItem className="gap-2 text-xs" onClick={() => setEditing({ item: f, focus: "time" })}>
                              <CalendarClock className="h-3.5 w-3.5" /> {f.status === "waiting" ? "Change time…" : "Remind me again…"}
                            </DropdownMenuItem>
                            <DropdownMenuItem className="gap-2 text-xs" onClick={() => setEditing({ item: f, focus: "message" })}>
                              <MessageSquareReply className="h-3.5 w-3.5" /> {f.auto_message ? "Edit follow-up message…" : "Add follow-up message…"}
                            </DropdownMenuItem>
                            {f.auto_message && f.status === "waiting" && (
                              <DropdownMenuItem className="gap-2 text-xs" onClick={() => void removeMessage(f)}>
                                <BellRing className="h-3.5 w-3.5" /> Remind me only
                              </DropdownMenuItem>
                            )}
                          </>
                        )}
                        {f.status !== "sending" && (
                          <>
                            <DropdownMenuSeparator />
                            {editable(f) ? (
                              <DropdownMenuItem className="gap-2 text-xs text-destructive focus:text-destructive" onClick={() => setStopping(f)}>
                                <BellOff className="h-3.5 w-3.5" /> Stop following up
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem className="gap-2 text-xs" onClick={() => void stop(f)}>
                                <Trash2 className="h-3.5 w-3.5" /> Remove from list
                              </DropdownMenuItem>
                            )}
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <FollowUpDialog
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editing?.focus === "message" ? "Follow-up message" : "Remind me"}
        description={editing ? `${editing.item.subject || "(no subject)"}. If nobody replied by then, you get a reminder.` : undefined}
        submitLabel="Save"
        initial={
          editing
            ? {
                choice:
                  editing.item.status === "waiting" ? { kind: "at", at: toLocalInput(new Date(editing.item.remind_at)) } : { kind: "days", days: 1 },
                auto: editing.focus === "message" || !!editing.item.auto_message,
                autoText: autoMessageText(editing.item.auto_message),
              }
            : undefined
        }
        sendsTo={editing ? [...editing.item.to, ...editing.item.cc] : undefined}
        onSubmit={async (value) => {
          const f = editing!.item;
          const when = followUpWhen(value.choice)!;
          const html = value.auto ? autoMessageHtml(value.autoText) : "";
          const next = await updateFollowUp(f.id, { ...when, auto_message: html });
          await replaceItem(next);
          toast.success(`You'll be reminded ${followUpTime(next.remind_at)} if nobody replies.`);
          void refreshFollowUps();
        }}
      />

      <AlertDialog open={!!stopping} onOpenChange={(open) => !open && setStopping(null)}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Stop following up?</AlertDialogTitle>
            <AlertDialogDescription>
              You won&apos;t get a reminder for this mail{stopping?.auto_message ? ", and the follow-up message won't be sent" : ""}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const f = stopping;
                setStopping(null);
                if (f) void stop(f);
              }}
            >
              Stop
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <MobileComposeButton />
    </div>
  );
}
