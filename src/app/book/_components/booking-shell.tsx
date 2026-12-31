"use client";

import type { ReactNode } from "react";
import { CalendarX2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** The page around a booking card: centred on wide screens, edge to edge on phones. */
export function BookingShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main className="flex min-h-svh w-full flex-col items-center bg-muted/40 dark:bg-background sm:px-4 sm:py-10">
      <div
        className={cn(
          "w-full max-w-5xl overflow-hidden bg-card text-card-foreground sm:rounded-2xl sm:border sm:border-border/70 sm:shadow-sm",
          className,
        )}
      >
        {children}
      </div>
      <footer className="py-6 text-center text-xs text-muted-foreground">
        Scheduling by{" "}
        <a href="https://airsend.in" target="_blank" rel="noopener noreferrer" className="font-medium text-foreground/80 hover:text-primary">
          AirSend
        </a>
      </footer>
    </main>
  );
}

/** The card while the page loads: the three parts as placeholders. */
export function BookingSkeleton() {
  return (
    <div className="flex flex-col lg:flex-row" aria-busy="true" aria-label="Loading">
      <div className="space-y-4 border-b border-border/60 p-6 lg:w-80 lg:shrink-0 lg:border-b-0 lg:border-r">
        <Skeleton className="h-12 w-12 rounded-full" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-16 w-full" />
      </div>
      <div className="flex-1 space-y-4 p-6">
        <Skeleton className="h-6 w-44" />
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: 35 }, (_, i) => (
            <Skeleton key={i} className="mx-auto aspect-square w-full max-w-11 rounded-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** A full-card message: page not available, link expired, error. */
export function BookingMessage({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center sm:py-24">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
        {icon ?? <CalendarX2 className="h-7 w-7" />}
      </div>
      <h1 className="text-xl font-semibold text-foreground">{title}</h1>
      {children && <div className="max-w-md text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}
