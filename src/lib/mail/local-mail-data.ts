// ============================================================================
// Everything the browser keeps about the signed-in user's mail: the `airsend`
// database (mail lists, settings, drafts, contacts), the `airsend-mailbody`
// ciphertext cache, the in-memory keys and the decrypted mails in memory.
// ============================================================================

import { db } from "@/db";
import { wipeMailBodies } from "@/db/mail-body-cache";
import { clearWipePending, markWipePending } from "@/db/wipe-pending";
import { clearPlaintextCache } from "./load-raw-mail";
import { dropAllMailboxKeys } from "./mail-keys";

/**
 * Logout: forget all of it. The databases reopen empty if the page keeps running. If the page goes
 * away first, the next page start finishes the job (db/wipe-pending.ts).
 */
export async function wipeLocalMailData(): Promise<void> {
  markWipePending();
  clearPlaintextCache();
  dropAllMailboxKeys();
  const results = await Promise.allSettled([wipeMailBodies(), db.delete({ disableAutoOpen: false })]);
  if (results.every((r) => r.status === "fulfilled")) clearWipePending();
}
