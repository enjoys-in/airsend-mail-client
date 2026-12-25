// ============================================================================
// After a reload: which stored uploads to offer ("N uploads didn't finish": Continue / Discard / Decide later), which
// to drop, and which belong to someone else. Pure (restore.test.ts).
//
//   keep     another account's upload, or one another open tab is still running (its Web Lock is held)
//   abandon  no complete copy of the bytes on this device (it couldn't be staged, or the copy was cut short), or
//            older than MAX_RESTORE_AGE_MS: its session is aborted (DELETE) and the record removed
//   offer    the rest, oldest first
// ============================================================================

import type { UploadRecord } from "./types";

/** Unfinished uploads are offered for a week; the staged copy is removed after that. */
export const MAX_RESTORE_AGE_MS = 7 * 24 * 60 * 60_000;

export interface RestorePlan {
  offer: UploadRecord[];
  abandon: UploadRecord[];
  keep: UploadRecord[];
}

export function planRestore(
  records: readonly UploadRecord[],
  opts: { email: string; liveTabs: ReadonlySet<string>; now: number },
): RestorePlan {
  const email = opts.email.trim().toLowerCase();
  const plan: RestorePlan = { offer: [], abandon: [], keep: [] };
  for (const r of records) {
    if (!email || r.accountEmail !== email) plan.keep.push(r);
    else if (r.ownerTab && opts.liveTabs.has(r.ownerTab)) plan.keep.push(r);
    else if (!r.staged || !r.stagedId) plan.abandon.push(r);
    else if (opts.now - r.updatedAt > MAX_RESTORE_AGE_MS) plan.abandon.push(r);
    else plan.offer.push(r);
  }
  plan.offer.sort((a, b) => a.createdAt - b.createdAt);
  return plan;
}

/** What the restore dialog says. */
export function restoreSummary(offer: readonly Pick<UploadRecord, "size">[]): { count: number; bytes: number; title: string } {
  const count = offer.length;
  const bytes = offer.reduce((n, r) => n + r.size, 0);
  return { count, bytes, title: count === 1 ? "1 upload didn't finish" : `${count} uploads didn't finish` };
}
