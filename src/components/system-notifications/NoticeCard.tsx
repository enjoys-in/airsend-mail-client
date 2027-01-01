"use client";

import { CircleCheck, ExternalLink, Info, OctagonAlert, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { canDismiss, safeLink, type NoticeLevel, type SystemNotice } from "./notices";

/** Each level's tint (the banner style of the mail list's vacation notice) and icon. */
export const LEVEL_STYLE: Record<NoticeLevel, { box: string; icon: LucideIcon; iconClass: string; hover: string; label: string }> = {
  info: {
    box: "border-blue-500/30 bg-blue-500/10 text-blue-950 dark:text-blue-100",
    icon: Info,
    iconClass: "text-blue-600 dark:text-blue-300",
    hover: "hover:bg-blue-500/15",
    label: "Information",
  },
  success: {
    box: "border-emerald-500/30 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100",
    icon: CircleCheck,
    iconClass: "text-emerald-600 dark:text-emerald-300",
    hover: "hover:bg-emerald-500/15",
    label: "Good news",
  },
  warning: {
    box: "border-amber-500/30 bg-amber-500/10 text-amber-950 dark:text-amber-100",
    icon: TriangleAlert,
    iconClass: "text-amber-600 dark:text-amber-300",
    hover: "hover:bg-amber-500/15",
    label: "Warning",
  },
  critical: {
    box: "border-red-500/40 bg-red-500/10 text-red-950 dark:text-red-100",
    icon: OctagonAlert,
    iconClass: "text-red-600 dark:text-red-300",
    hover: "hover:bg-red-500/15",
    label: "Critical",
  },
};

/**
 * One notice: icon, title, message (as text: newlines kept, never HTML), its link (http(s) only, new tab) and a close
 * button when it can be closed. `variant`: "banner" (tinted strip, message clamped) or "item" (a row of the
 * Notifications menu, full message). `onDismiss` absent: no close button (the super admin's preview).
 */
export function NoticeCard({
  notice,
  variant = "banner",
  onDismiss,
  extra,
  className,
}: {
  notice: SystemNotice;
  variant?: "banner" | "item";
  onDismiss?: (notice: SystemNotice) => void;
  /** Rendered next to the actions (the banner's "1 of 3"). */
  extra?: React.ReactNode;
  className?: string;
}) {
  const style = LEVEL_STYLE[notice.level] ?? LEVEL_STYLE.info;
  const Icon = style.icon;
  const href = safeLink(notice.link_url);
  const dismissible = Boolean(onDismiss) && canDismiss(notice);
  const banner = variant === "banner";

  return (
    <div
      role={notice.level === "critical" || notice.level === "warning" ? "alert" : "status"}
      aria-label={`${style.label}: ${notice.title}`}
      className={cn(
        "flex items-start gap-2.5 text-xs sm:text-sm",
        banner ? cn("rounded-xl border px-3 py-2", style.box) : "px-4 py-3",
        className,
      )}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", style.iconClass)} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium leading-5 break-words">{notice.title}</p>
        <p
          className={cn(
            "whitespace-pre-line break-words leading-5",
            banner ? "line-clamp-2 opacity-90" : "text-muted-foreground",
          )}
          title={banner ? notice.message : undefined}
        >
          {notice.message}
        </p>
        {href && (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="mt-1 inline-flex items-center gap-1 font-medium underline underline-offset-4 hover:opacity-80"
          >
            {notice.link_label || "Learn more"}
            <ExternalLink className="size-3" aria-hidden />
          </a>
        )}
      </div>
      {(extra || dismissible) && (
        <div className="flex shrink-0 items-center gap-1">
          {extra}
          {dismissible && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn("size-7 rounded-lg", banner ? style.hover : "text-muted-foreground")}
              aria-label={`Dismiss "${notice.title}"`}
              onClick={() => onDismiss?.(notice)}
            >
              <X className="size-3.5" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
