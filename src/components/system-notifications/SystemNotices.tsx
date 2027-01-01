"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { NoticeCard } from "./NoticeCard";
import type { SystemNotice } from "./notices";
import { dismissNotice, useVisibleNotices } from "./store";

/**
 * The strip under the top bar (webmail and h-panel): the most severe, newest notice from the super admin, with "1 of 3"
 * to page through the rest. Nothing when there is none. The full list is in the top bar's Notifications menu.
 */
export function SystemNoticeBanner({ className }: { className?: string }) {
  return <NoticeStrip notices={useVisibleNotices()} onDismiss={dismissNotice} className={className} />;
}

/** The strip itself, for given notices (SystemNoticeBanner; the super admin's preview). */
export function NoticeStrip({
  notices,
  onDismiss,
  className,
}: {
  notices: SystemNotice[];
  onDismiss?: (notice: SystemNotice) => void;
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  // A notice gone (ended, dismissed): stay in range
  useEffect(() => {
    if (index > 0 && index >= notices.length) setIndex(Math.max(0, notices.length - 1));
  }, [index, notices.length]);
  if (!notices.length) return null;
  const at = Math.min(index, notices.length - 1);
  const notice = notices[at];
  const pager =
    notices.length > 1 ? (
      <div className="flex items-center gap-0.5 text-[11px] tabular-nums opacity-80">
        <Button type="button" variant="ghost" size="icon" className="size-6 rounded-md" aria-label="Previous notification"
          onClick={() => setIndex((at - 1 + notices.length) % notices.length)}>
          <ChevronLeft className="size-3.5" />
        </Button>
        <span aria-live="polite">{at + 1} of {notices.length}</span>
        <Button type="button" variant="ghost" size="icon" className="size-6 rounded-md" aria-label="Next notification"
          onClick={() => setIndex((at + 1) % notices.length)}>
          <ChevronRight className="size-3.5" />
        </Button>
      </div>
    ) : null;
  return (
    <div className={cn("px-2 pt-2 sm:px-3", className)}>
      <NoticeCard key={notice.id} notice={notice} onDismiss={onDismiss} extra={pager} />
    </div>
  );
}

/**
 * The super admin's notices inside the top bar's Notifications menu (webmail and h-panel). null when there are none,
 * so the menu keeps its own "No notifications" text.
 */
export function SystemNoticeList({ className }: { className?: string }) {
  return <NoticeItems notices={useVisibleNotices()} onDismiss={dismissNotice} className={className} />;
}

/** The Notifications menu's rows, for given notices (SystemNoticeList; the super admin's preview). */
export function NoticeItems({
  notices,
  onDismiss,
  className,
}: {
  notices: SystemNotice[];
  onDismiss?: (notice: SystemNotice) => void;
  className?: string;
}) {
  if (!notices.length) return null;
  return (
    <div className={cn("divide-y divide-border/50", className)}>
      {notices.map((notice) => (
        <NoticeCard key={notice.id} notice={notice} variant="item" onDismiss={onDismiss} />
      ))}
    </div>
  );
}

/** How many notices show now (the Notifications button's dot). */
export function useSystemNoticeCount(): number {
  return useVisibleNotices().length;
}
