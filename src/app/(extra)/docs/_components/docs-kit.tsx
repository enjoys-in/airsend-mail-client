"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  Info,
  Lightbulb,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ types */

export interface DocsTocItem {
  id: string;
  label: string;
}

/* ----------------------------------------------------------------- layout */

/**
 * Minimal 3-column Mintlify-style documentation shell.
 * Marks `[data-docs-wide]` so `docs/layout.tsx` expands to hold the sticky right TOC rail.
 */
export function DocsPageShell({
  toc,
  children,
}: {
  toc?: DocsTocItem[];
  children: ReactNode;
}) {
  return (
    <div data-docs-wide="" className="flex items-start gap-10 xl:gap-12">
      <article className="min-w-0 flex-1 space-y-10 pb-8">{children}</article>

      {toc && toc.length > 0 && (
        <aside
          aria-label="On this page"
          className="sticky top-16 hidden max-h-[calc(100dvh-5rem)] w-52 shrink-0 self-start overflow-y-auto overscroll-contain xl:block"
        >
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#827e85]">
            On this page
          </p>
          <ul className="space-y-2 border-l border-black/[0.08] text-[12.5px] dark:border-white/[0.09]">
            {toc.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="-ml-px block border-l border-transparent pl-3.5 font-normal text-[#5f5d60] transition-colors hover:border-[#0f0f10] hover:text-[#0f0f10] dark:text-[#9c9aa2] dark:hover:border-white dark:hover:text-white"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- header */

export function DocsPageHeader({
  section,
  title,
  badge,
  description,
}: {
  section?: string;
  title: string;
  badge?: string;
  description?: string;
}) {
  return (
    <header className="border-b border-black/[0.07] pb-7 dark:border-white/[0.08]">
      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex items-center gap-1.5 text-xs text-[#827e85]"
      >
        <Link
          href="/docs"
          className="transition-colors hover:text-[#0f0f10] dark:hover:text-white"
        >
          Docs
        </Link>
        {section && (
          <>
            <ChevronRight className="size-3 opacity-60" />
            <span className="font-medium text-[#5f5d60] dark:text-[#b4b1ba]">
              {section}
            </span>
          </>
        )}
      </nav>

      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="text-3xl font-semibold tracking-[-0.04em] text-[#0f0f10] sm:text-4xl dark:text-[#f5f4f6]">
          {title}
        </h1>
        {badge && (
          <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:border-amber-400/25 dark:text-amber-300">
            {badge}
          </span>
        )}
      </div>

      {description && (
        <p className="mt-3 max-w-2xl text-[15px] font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
          {description}
        </p>
      )}
    </header>
  );
}

/* ---------------------------------------------------------------- section */

export function DocsSection({
  id,
  title,
  badge,
  description,
  children,
}: {
  id: string;
  title: string;
  badge?: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="group/docsec scroll-mt-20 space-y-4 border-t border-black/[0.06] pt-8 first-of-type:border-t-0 first-of-type:pt-0 dark:border-white/[0.07]"
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold tracking-[-0.025em] text-[#0f0f10] sm:text-[22px] dark:text-[#f5f4f6]">
            {title}
          </h2>
          {badge && (
            <span className="inline-flex items-center rounded-full border border-[#6d55c7]/25 bg-[#6d55c7]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6d55c7] dark:border-[#9580ff]/30 dark:text-[#b2a1ff]">
              {badge}
            </span>
          )}
          <a
            href={`#${id}`}
            aria-label={`Link to ${title}`}
            className="text-sm text-[#a4a0a8] opacity-0 transition-opacity hover:text-[#0f0f10] group-hover/docsec:opacity-100 focus-visible:opacity-100 dark:hover:text-white"
          >
            #
          </a>
        </div>
        {description && (
          <p className="text-[14px] font-normal text-[#5f5d60] dark:text-[#a2a0a6]">
            {description}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}

/* ---------------------------------------------------------------- callout */

const CALLOUT_STYLES = {
  warning: {
    icon: AlertTriangle,
    wrap: "border-amber-500/25 bg-amber-500/[0.06] dark:border-amber-400/20 dark:bg-amber-500/[0.07]",
    iconColor: "text-amber-600 dark:text-amber-400",
  },
  info: {
    icon: Info,
    wrap: "border-black/[0.08] bg-[#f4f1f2]/70 dark:border-white/[0.1] dark:bg-white/[0.03]",
    iconColor: "text-[#5f5d60] dark:text-[#a2a0a6]",
  },
  tip: {
    icon: Lightbulb,
    wrap: "border-emerald-600/20 bg-emerald-500/[0.06] dark:border-emerald-400/20 dark:bg-emerald-500/[0.07]",
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
} as const;

export function DocsCallout({
  variant = "info",
  title,
  children,
}: {
  variant?: keyof typeof CALLOUT_STYLES;
  title: string;
  children: ReactNode;
}) {
  const s = CALLOUT_STYLES[variant];
  const Icon = s.icon;
  return (
    <div
      role="note"
      className={cn("flex gap-3 rounded-2xl border p-4 sm:p-5", s.wrap)}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", s.iconColor)} aria-hidden="true" />
      <div className="min-w-0 space-y-1.5 text-[13.5px] leading-relaxed text-[#3d3a40] dark:text-[#c7c5cc]">
        <p className="font-semibold text-[#0f0f10] dark:text-white">{title}</p>
        <div>{children}</div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------- copy / code */

export function DocsCopyChip({
  label,
  value,
  className,
}: {
  label?: string;
  value: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const onCopy = () => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <button
      type="button"
      onClick={onCopy}
      title={`Copy ${value}`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-2.5 py-1 font-mono text-[11.5px] text-[#2c2a2f] transition-colors hover:border-black/20 hover:bg-[#fafafa] dark:border-white/[0.1] dark:bg-[#17171f] dark:text-[#d8d6dd] dark:hover:border-white/20",
        className
      )}
    >
      {label ? (
        <span className="font-sans text-[11px] font-medium text-[#827e85]">
          {label}
        </span>
      ) : null}
      <span className="truncate">{value}</span>
      {copied ? (
        <Check className="size-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
      ) : (
        <Copy className="size-3 shrink-0 opacity-55" />
      )}
    </button>
  );
}

const METHOD_BADGE = {
  GET: "border-emerald-600/20 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:text-emerald-300",
  POST: "border-sky-600/20 bg-sky-500/10 text-sky-700 dark:border-sky-400/25 dark:text-sky-300",
} as const;

export function DocsEndpointCard({
  method,
  url,
  action,
  children,
}: {
  method: keyof typeof METHOD_BADGE;
  url: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-black/[0.08] bg-white dark:border-white/[0.09] dark:bg-[#111117]">
      <div className="flex flex-col justify-between gap-3 border-b border-black/[0.07] bg-[#fafafa] px-4 py-3 sm:flex-row sm:items-center sm:px-5 dark:border-white/[0.08] dark:bg-[#15151d]">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              "inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wide",
              METHOD_BADGE[method]
            )}
          >
            {method}
          </span>
          <DocsCopyChip
            value={url}
            className="min-w-0 max-w-full border-transparent bg-transparent px-1 py-0.5 hover:border-black/[0.08] dark:border-transparent dark:bg-transparent dark:hover:border-white/[0.1]"
          />
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="space-y-6 p-4 sm:p-5">{children}</div>
    </div>
  );
}

export function DocsCodePanel({
  title = "Response",
  code,
}: {
  title?: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);

  const onCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-black/[0.1] bg-[#0d0d11] dark:border-white/[0.1]">
      <div className="flex items-center justify-between border-b border-white/[0.08] px-3.5 py-2">
        <span className="text-[11px] font-medium text-[#9c9aa2]">{title}</span>
        <button
          type="button"
          onClick={onCopy}
          aria-label={`Copy ${title}`}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-[#9c9aa2] transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          {copied ? (
            <>
              <Check className="size-3 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="size-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="max-h-72 overflow-auto p-4 font-mono text-[12.5px] leading-relaxed text-emerald-400">
        {code}
      </pre>
    </div>
  );
}

/* ------------------------------------------------------------------ pager */

export function DocsPager({
  prev,
  next,
}: {
  prev?: { label: string; href: string };
  next?: { label: string; href: string };
}) {
  return (
    <div className="mt-10 grid grid-cols-1 gap-3 border-t border-black/[0.07] pt-8 sm:grid-cols-2 dark:border-white/[0.08]">
      {prev ? (
        <Link
          href={prev.href}
          className="group flex flex-col rounded-2xl border border-black/[0.08] bg-white p-4 transition-colors hover:border-black/20 dark:border-white/[0.09] dark:bg-[#111117] dark:hover:border-white/20"
        >
          <span className="flex items-center gap-1 text-[11px] text-[#827e85]">
            <ArrowLeft className="size-3 transition-transform group-hover:-translate-x-0.5" />
            Previous
          </span>
          <span className="mt-1 text-sm font-semibold text-[#0f0f10] dark:text-white">
            {prev.label}
          </span>
        </Link>
      ) : (
        <div />
      )}
      {next ? (
        <Link
          href={next.href}
          className="group flex flex-col items-end rounded-2xl border border-black/[0.08] bg-white p-4 text-right transition-colors hover:border-black/20 dark:border-white/[0.09] dark:bg-[#111117] dark:hover:border-white/20"
        >
          <span className="flex items-center gap-1 text-[11px] text-[#827e85]">
            Next
            <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
          </span>
          <span className="mt-1 text-sm font-semibold text-[#0f0f10] dark:text-white">
            {next.label}
          </span>
        </Link>
      ) : (
        <div />
      )}
    </div>
  );
}
