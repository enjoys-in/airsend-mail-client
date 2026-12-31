"use client";

import React from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { parseRecipient } from "./recipient-summary";

/**
 * The first few recipients of an open mail, then a "+N more" that opens every recipient. The line can sit inside the
 * conversation's collapse button, so the trigger is a span and no click on it or in the list reaches that button.
 */
export function RecipientLine({
  recipients,
  prefix,
  shown = 3,
  className,
}: {
  recipients: readonly string[];
  prefix?: string;
  shown?: number;
  className?: string;
}) {
  const list = recipients.map(parseRecipient).filter((r) => r.name || r.address);
  if (list.length === 0) return null;
  const head = list.slice(0, shown).map((r) => r.name).join(", ");
  const extra = list.length - shown;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <span className={cn("flex min-w-0 items-baseline gap-1", className)}>
      <span className="min-w-0 truncate" title={list.map((r) => r.address).join(", ")}>
        {prefix ? `${prefix} ` : ""}
        {head}
      </span>
      {extra > 0 && (
        <Popover>
          <PopoverTrigger asChild>
            <span
              role="button"
              tabIndex={0}
              onClick={stop}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                e.stopPropagation();
                e.currentTarget.click();
              }}
              className="shrink-0 cursor-pointer rounded font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              aria-label={`Show all ${list.length} recipients`}
            >
              +{extra} more
            </span>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 p-0" onClick={stop} onKeyDown={stop}>
            <div className="border-b border-border/70 px-3 py-2 text-xs font-medium">{list.length} recipients</div>
            <ul className="max-h-72 overflow-auto py-1 text-xs">
              {list.map((r, i) => (
                <li key={`${r.address}-${i}`} className="px-3 py-1.5">
                  {r.name !== r.address ? (
                    <>
                      <div className="truncate font-medium text-foreground">{r.name}</div>
                      <div className="truncate text-muted-foreground select-all">{r.address}</div>
                    </>
                  ) : (
                    <div className="truncate text-foreground select-all">{r.address}</div>
                  )}
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
      )}
    </span>
  );
}
