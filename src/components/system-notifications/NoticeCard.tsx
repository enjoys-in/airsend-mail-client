"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CircleCheck, ExternalLink, Info, OctagonAlert, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { sanitizeNoticeHtml } from "./notice-html";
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

/** How an HTML notice's own markup looks inside a card: compact, in the card's colours, never wider than the card. */
const HTML_CONTENT = cn(
  "break-words leading-5",
  "[&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
  "[&_p]:my-1 [&_div]:my-0",
  "[&_h1]:my-1 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:my-1 [&_h2]:font-semibold [&_h3]:my-1 [&_h3]:font-semibold",
  "[&_h4]:my-1 [&_h4]:font-semibold [&_h5]:my-1 [&_h5]:font-semibold [&_h6]:my-1 [&_h6]:font-semibold",
  "[&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-5",
  "[&_a]:font-medium [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:opacity-80",
  "[&_blockquote]:my-1 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3",
  "[&_pre]:my-1 [&_pre]:whitespace-pre-wrap [&_pre]:rounded-md [&_pre]:bg-foreground/5 [&_pre]:p-2 [&_code]:font-mono [&_code]:text-[0.9em]",
  "[&_img]:my-1 [&_img]:inline-block [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-md",
  "[&_hr]:my-2 [&_hr]:border-border",
  "[&_table]:my-1 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_table]:border-collapse",
  "[&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-border [&_th]:px-2 [&_th]:py-1 [&_th]:text-left",
);

/** Until the page is in the browser (sanitizing needs the DOM): the server and the first render show no HTML. */
function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * An HTML notice's message: sanitized again here, clamped to a few lines (the strip: 3, the menu: 5) so a long one
 * can't take over the layout, with "Show more" / "Show less" when there is more.
 */
function HtmlMessage({ html, banner }: { html: string; banner: boolean }) {
  const mounted = useMounted();
  const clean = useMemo(() => (mounted ? sanitizeNoticeHtml(html) : ""), [mounted, html]);
  const ref = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    // Images load after the first measure
    el.querySelectorAll("img").forEach((img) => img.addEventListener("load", measure, { once: true }));
    return () => observer.disconnect();
  }, [clean, expanded]);

  if (!clean) return null;
  return (
    <div className={banner ? "opacity-90" : "text-muted-foreground"}>
      <div
        ref={ref}
        className={cn(HTML_CONTENT, !expanded && (banner ? "max-h-[3.75rem] overflow-hidden" : "max-h-[6.25rem] overflow-hidden"))}
        dangerouslySetInnerHTML={{ __html: clean }}
      />
      {(overflows || expanded) && (
        <button
          type="button"
          className="mt-0.5 text-[11px] font-medium underline underline-offset-4 hover:opacity-80"
          aria-expanded={expanded}
          onClick={(e) => {
            // Inside the Notifications menu: don't let the menu take the click
            e.stopPropagation();
            setExpanded((v) => !v);
          }}
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}

/**
 * One notice: icon, title, message, its link (http(s) only, new tab) and a close button when it can be closed. A
 * plain-text message shows as text (newlines kept, never HTML); an HTML one is sanitized again and clamped with "Show
 * more". `variant`: "banner" (tinted strip, message clamped) or "item" (a row of the Notifications menu; a text
 * message in full). `onDismiss` absent: no close button.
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
        {notice.format === "html" ? (
          <HtmlMessage key={notice.id} html={notice.message} banner={banner} />
        ) : (
          <p
            className={cn(
              "whitespace-pre-line break-words leading-5",
              banner ? "line-clamp-2 opacity-90" : "text-muted-foreground",
            )}
            title={banner ? notice.message : undefined}
          >
            {notice.message}
          </p>
        )}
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
