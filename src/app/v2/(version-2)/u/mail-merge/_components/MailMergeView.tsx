"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, Loader2, Lock, Pause, Play, Plus, RefreshCw, Users, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { MAIL_MERGE_OFF_TEXT, useFollowUps, useMailMerges, useMailToolLimits } from "@/hooks/use-mail-tools";
import { controlMerge, getMerge, type MergeDetail, type MergeRecipientStatus, type MergeStatus, type MergeView } from "@/lib/api/mail-merges";
import { followUpTime } from "@/lib/api/follow-ups";
import { MobileMailSidebar } from "@/app/v2/(version-2)/_components/mail/MobileMailSidebar";
import { MergeWizard } from "./MergeWizard";

const STATUS: Record<MergeStatus, { label: string; className: string }> = {
  sending: { label: "Sending", className: "bg-primary/10 text-primary border-primary/20" },
  paused: { label: "Paused", className: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25" },
  done: { label: "Done", className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25" },
  cancelled: { label: "Cancelled", className: "bg-muted text-muted-foreground border-border" },
};

const RECIPIENT: Record<MergeRecipientStatus, { label: string; className: string }> = {
  pending: { label: "Waiting", className: "text-muted-foreground" },
  sent: { label: "Sent", className: "text-emerald-700 dark:text-emerald-400" },
  skipped: { label: "Skipped", className: "text-amber-700 dark:text-amber-400" },
  failed: { label: "Failed", className: "text-destructive" },
};

const progressOf = (m: MergeView) => (m.total ? Math.round(((m.sent + m.skipped + m.failed) / m.total) * 100) : 0);

function Counts({ m }: { m: MergeView }) {
  return (
    <span className="text-xs text-muted-foreground tabular-nums">
      {m.sent} of {m.total} sent
      {m.skipped > 0 && ` · ${m.skipped} skipped`}
      {m.failed > 0 && <span className="text-destructive"> · {m.failed} failed</span>}
    </span>
  );
}

/** One merge: every recipient and how it went. Loads again when the list shows it changed. */
function MergeDetailDialog({ merge, onClose }: { merge: MergeView | null; onClose: () => void }) {
  const [detail, setDetail] = useState<MergeDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | MergeRecipientStatus>("all");
  const id = merge?.id ?? null;
  const stamp = merge ? `${merge.status}:${merge.sent}:${merge.skipped}:${merge.failed}` : "";

  useEffect(() => {
    if (!id) {
      setDetail(null);
      setFilter("all");
      return;
    }
    let cancelled = false;
    getMerge(id)
      .then((d) => !cancelled && (setDetail(d), setError(null)))
      .catch((e) => !cancelled && setError((e as Error).message));
    return () => {
      cancelled = true;
    };
  }, [id, stamp]);

  const recipients = (detail?.recipients ?? []).filter((r) => filter === "all" || r.status === filter);

  return (
    <Dialog open={!!merge} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-base">{merge?.name || merge?.subject || "Mail merge"}</DialogTitle>
          <DialogDescription className="text-xs">
            {merge && (
              <>
                From {merge.from} · {merge.per_minute} per minute · started {followUpTime(merge.created_at)}
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        {merge && (
          <div className="space-y-3">
            <div className="space-y-1">
              <Progress value={progressOf(merge)} className="h-1.5" />
              <Counts m={merge} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs">
                <span className="text-muted-foreground">Subject: </span>
                {merge.subject}
              </p>
              <Select value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
                <SelectTrigger className="h-8 w-32 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">
                    Everyone
                  </SelectItem>
                  {(Object.keys(RECIPIENT) as MergeRecipientStatus[]).map((s) => (
                    <SelectItem key={s} value={s} className="text-xs">
                      {RECIPIENT[s].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {error && !detail ? (
              <p className="py-6 text-center text-sm text-destructive">{error}</p>
            ) : !detail ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <ul className="max-h-[50vh] divide-y overflow-y-auto rounded-lg border">
                {recipients.length === 0 && <li className="p-4 text-center text-xs text-muted-foreground">Nobody here.</li>}
                {recipients.map((r) => (
                  <li key={r.email} className="flex items-center gap-3 px-3 py-2 text-xs">
                    <span className="min-w-0 flex-1 truncate">{r.email}</span>
                    {r.error && <span className="min-w-0 max-w-[45%] truncate text-muted-foreground" title={r.error}>{r.error}</span>}
                    {r.sent_at && <span className="shrink-0 tabular-nums text-muted-foreground">{followUpTime(r.sent_at)}</span>}
                    <span className={cn("w-14 shrink-0 text-right font-medium", RECIPIENT[r.status]?.className)}>{RECIPIENT[r.status]?.label ?? r.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function MailMergeView() {
  const router = useRouter();
  const followUps = useFollowUps();
  // The organization admin may turn mail merge off for this mailbox: the page stays, without the form
  const { mailMergeAllowed } = useMailToolLimits();
  const { available, items, isLoading, error, isRevalidating, revalidate, mutate } = useMailMerges({
    refreshInterval: 30_000,
    enabled: followUps.available,
  });
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<MergeView | null>(null);

  // Mail merge came with follow-ups: an API without them has neither
  useEffect(() => {
    if ((!followUps.isLoading && !followUps.available) || (!isLoading && !available)) router.replace("/v2/u/mail/inbox");
  }, [followUps.isLoading, followUps.available, isLoading, available, router]);

  const control = async (m: MergeView, action: "pause" | "resume" | "cancel") => {
    setBusy(m.id);
    try {
      const next = await controlMerge(m.id, action);
      await mutate((cur) => (cur ? { ...cur, items: cur.items.map((x) => (x.id === next.id ? next : x)) } : cur));
      toast.success(action === "pause" ? "Paused" : action === "resume" ? "Sending again" : "Cancelled. No more messages go out.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const opened = items.find((m) => m.id === openId) ?? null;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <MobileMailSidebar />
          <Users className="h-4 w-4 text-muted-foreground" />
          <h1 className="text-sm font-semibold">{creating ? "New mail merge" : "Mail merge"}</h1>
        </div>
        {!creating && (
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => void revalidate()} disabled={isRevalidating}>
              <RefreshCw className={cn("h-3.5 w-3.5", isRevalidating && "animate-spin")} /> <span className="hidden sm:inline">Refresh</span>
            </Button>
            {mailMergeAllowed && (
              <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setCreating(true)}>
                <Plus className="h-3.5 w-3.5" /> New mail merge
              </Button>
            )}
          </div>
        )}
      </div>

      {!mailMergeAllowed && (
        <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-muted-foreground">
          <Lock className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          {MAIL_MERGE_OFF_TEXT}.
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {creating && mailMergeAllowed ? (
          <MergeWizard
            onCancel={() => setCreating(false)}
            onDone={(merge) => {
              setCreating(false);
              void mutate((cur) => (cur ? { ...cur, items: [merge, ...cur.items.filter((x) => x.id !== merge.id)] } : cur));
            }}
          />
        ) : isLoading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : error && items.length === 0 ? (
          <div className="space-y-2 p-8 text-center text-sm text-muted-foreground">
            <p>{error instanceof Error ? error.message : "Could not load mail merges"}</p>
            <Button variant="outline" size="sm" onClick={() => void revalidate()}>
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="mx-auto flex max-w-md flex-col items-center gap-3 p-12 text-center text-sm text-muted-foreground">
            <Users className="h-8 w-8 opacity-40" />
            <p>
              Send one personal message to each person on a list. Each gets their own email, with their name and details filled in, and an unsubscribe
              link. They go out at a steady pace and count toward your daily sending limit.
            </p>
            {mailMergeAllowed && (
              <Button size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
                <Plus className="h-3.5 w-3.5" /> New mail merge
              </Button>
            )}
          </div>
        ) : (
          <ul className="divide-y">
            {items.map((m) => {
              const status = STATUS[m.status] ?? STATUS.sending;
              const isBusy = busy === m.id;
              const live = m.status === "sending" || m.status === "paused";
              return (
                <li key={m.id} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40">
                  <button type="button" className="min-w-0 flex-1 space-y-1 text-left" onClick={() => setOpenId(m.id)}>
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">{m.name || m.subject || "(no subject)"}</span>
                      <Badge variant="outline" className={cn("h-5 shrink-0 px-1.5 text-[10px] font-medium", status.className)}>
                        {status.label}
                      </Badge>
                    </div>
                    {m.name && <p className="truncate text-xs text-muted-foreground">{m.subject}</p>}
                    <Progress value={progressOf(m)} className="h-1.5 max-w-md" />
                    <div className="flex flex-wrap items-center gap-x-2">
                      <Counts m={m} />
                      {m.status === "sending" && m.next_run_at && (
                        <span className="text-xs text-muted-foreground">· next {followUpTime(m.next_run_at)}</span>
                      )}
                    </div>
                    {m.error && (
                      <p className={cn("flex items-center gap-1 truncate text-xs", live ? "text-amber-700 dark:text-amber-400" : "text-destructive")}>
                        <AlertTriangle className="h-3 w-3 shrink-0" /> {m.error}
                      </p>
                    )}
                  </button>
                  {isBusy ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                  ) : live ? (
                    <div className="flex shrink-0 items-center gap-1">
                      {m.status === "sending" ? (
                        <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => void control(m, "pause")}>
                          <Pause className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Pause</span>
                        </Button>
                      ) : (
                        <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs" disabled={!mailMergeAllowed} onClick={() => void control(m, "resume")}>
                          <Play className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Resume</span>
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs hover:text-destructive" onClick={() => setCancelling(m)}>
                        <X className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Cancel</span>
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <MergeDetailDialog merge={opened} onClose={() => setOpenId(null)} />

      <AlertDialog open={!!cancelling} onOpenChange={(open) => !open && setCancelling(null)}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Cancel this mail merge?</AlertDialogTitle>
            <AlertDialogDescription>
              {cancelling ? `${cancelling.pending} messages not sent yet won't go out.` : ""} Messages already sent stay sent. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep sending</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                const m = cancelling;
                setCancelling(null);
                if (m) void control(m, "cancel");
              }}
            >
              Cancel merge
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
