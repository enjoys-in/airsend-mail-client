"use client";

import { Loader2 } from "lucide-react";

/**
 * Covers the Tasks pages while access is verified again after a role or app-access change, so nothing stored stays
 * visible until the answer is in. Host-styled: it sits on the Tasks frame, outside the Tasks providers.
 */
export function AccessChecking() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-background text-muted-foreground"
    >
      <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
      <p className="text-sm">Checking access…</p>
    </div>
  );
}
