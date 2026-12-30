"use client";

import React from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudOff,
  CloudUpload,
  Loader2,
  Pause,
  Play,
  RotateCw,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { uploadManager, type UploadView } from "@/lib/upload/queue";
import { useUploads } from "@/lib/upload/queue/use-uploads";
import { bytesText, headerText, statusLine } from "@/lib/upload/queue/format";

// ---------------------------------------------------------------------------
// The floating upload panel: every upload of the app (Files, chat attachments, team files), on every page. One row per
// file with its progress, speed and time left, and Pause / Resume / Cancel / Retry. Collapsible; it goes away when
// nothing is left in it.
// ---------------------------------------------------------------------------

const ACTIVE = new Set<UploadView["status"]>(["queued", "uploading", "retrying", "saving"]);

function useNow(enabled: boolean): number {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!enabled) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [enabled]);
  return now;
}

function StatusIcon({ u }: { u: UploadView }) {
  const cls = "size-4 shrink-0";
  switch (u.status) {
    case "done":
      return <Check className={cn(cls, "text-emerald-500")} />;
    case "failed":
      return <AlertTriangle className={cn(cls, "text-destructive")} />;
    case "paused":
      return <Pause className={cn(cls, "text-muted-foreground")} />;
    case "queued":
      return <Clock className={cn(cls, "text-muted-foreground")} />;
    case "retrying":
      return <CloudOff className={cn(cls, "text-amber-500")} />;
    default:
      return <Loader2 className={cn(cls, "animate-spin text-primary")} />;
  }
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </button>
  );
}

function Row({ u, now }: { u: UploadView; now: number }) {
  const pct = u.size > 0 ? Math.min(100, Math.round((u.sent / u.size) * 100)) : 0;
  const active = ACTIVE.has(u.status);
  const failed = u.status === "failed";
  return (
    <li className="flex items-start gap-2.5 px-3 py-2.5">
      <div className="pt-0.5">
        <StatusIcon u={u} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium leading-5" title={u.name}>
          {u.name}
        </p>
        <p className={cn("truncate text-xs leading-4", failed ? "text-destructive" : "text-muted-foreground")} title={statusLine(u, now)}>
          {statusLine(u, now)}
        </p>
        {failed && u.errorHelp && (
          <a href={u.errorHelp} target="_blank" rel="noreferrer" className="text-xs font-medium text-primary underline-offset-4 hover:underline">
            How to set the bucket&apos;s CORS rules
          </a>
        )}
        {(active || u.status === "paused") && (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div
              className={cn("h-full rounded-full transition-[width] duration-300", u.status === "paused" ? "bg-muted-foreground/50" : "bg-primary")}
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
        {active && !u.resumable && u.note?.startsWith("Won't continue") && (
          <p className="mt-1 text-[11px] leading-4 text-muted-foreground/80">{u.note}</p>
        )}
      </div>
      <div className="-mr-1 flex items-center">
        {active && u.status !== "saving" && (
          <IconButton label="Pause" onClick={() => uploadManager.pause(u.id)}>
            <Pause className="size-3.5" />
          </IconButton>
        )}
        {u.status === "paused" && (
          <IconButton label={u.restored ? "Continue" : "Resume"} onClick={() => void uploadManager.resume(u.id)}>
            <Play className="size-3.5" />
          </IconButton>
        )}
        {failed && u.source !== "chat" && (
          <IconButton label="Retry" onClick={() => uploadManager.retry(u.id)}>
            <RotateCw className="size-3.5" />
          </IconButton>
        )}
        {u.status !== "done" && (
          <IconButton
            label={active ? "Cancel upload" : "Discard"}
            onClick={() => (active ? uploadManager.cancel(u.id) : uploadManager.dismiss(u.id))}
          >
            <X className="size-3.5" />
          </IconButton>
        )}
      </div>
    </li>
  );
}

export function UploadPanel() {
  const { uploads } = useUploads();
  // Phones start collapsed: expanded, the list takes most of the screen
  const [collapsed, setCollapsed] = React.useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches,
  );
  const anyRetrying = uploads.some((u) => u.status === "retrying" && u.retryAt);
  const now = useNow(anyRetrying);
  if (!uploads.length) return null;

  const active = uploads.filter((u) => ACTIVE.has(u.status));
  const total = active.reduce((n, u) => n + u.size, 0);
  const sent = active.reduce((n, u) => n + u.sent, 0);
  const pct = total > 0 ? Math.round((sent / total) * 100) : 100;
  const onlyDone = uploads.every((u) => u.status === "done");
  // Newest first, unfinished above finished.
  const rows = [...uploads].sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || b.createdAt - a.createdAt);

  return (
    <section
      aria-label="Uploads"
      className="fixed inset-x-2 bottom-2 z-[60] flex max-h-[min(28rem,55svh)] flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-2xl sm:inset-x-auto sm:bottom-[5.5rem] sm:right-4 sm:w-[23rem]"
    >
      <header className="flex items-center gap-2 border-b border-border/60 px-3 py-2">
        <CloudUpload className="size-4 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-5">{headerText(uploads)}</p>
          {active.length > 0 && (
            <p className="truncate text-xs leading-4 text-muted-foreground">
              {bytesText(sent)} of {bytesText(total)} · {pct}%
            </p>
          )}
        </div>
        <IconButton label={collapsed ? "Show uploads" : "Hide uploads"} onClick={() => setCollapsed((c) => !c)}>
          {collapsed ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </IconButton>
        {active.length === 0 && (
          <IconButton
            label={onlyDone ? "Close" : "Clear finished"}
            onClick={() => {
              uploadManager.clearFinished();
              for (const u of uploads) if (u.status === "failed") uploadManager.dismiss(u.id);
            }}
          >
            <X className="size-4" />
          </IconButton>
        )}
      </header>
      {active.length > 0 && collapsed && (
        <div className="h-0.5 bg-muted">
          <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
      )}
      {!collapsed && (
        <ul className="min-h-0 flex-1 divide-y divide-border/60 overflow-y-auto">
          {rows.map((u) => (
            <Row key={u.id} u={u} now={now} />
          ))}
        </ul>
      )}
    </section>
  );
}
