// ============================================================================
// Everything the browser keeps about the signed-in user: the `airsend`
// database (mail lists, settings, drafts, contacts), the `airsend-mailbody`
// ciphertext cache, the API cache, the workspace / tasks / files databases,
// the in-memory keys and the decrypted mails in memory.
// ============================================================================

import { db } from "@/db";
import { wipeMailBodies } from "@/db/mail-body-cache";
import { clearWipePending, deleteUserCaches, deleteUserDatabases, deleteUserStorage, markWipePending } from "@/db/wipe-pending";
import { clearQueryCache } from "@/lib/cache/query-cache";
import { clearPlaintextCache } from "./load-raw-mail";
import { dropAllMailboxKeys } from "./mail-keys";

/**
 * Sign-out: what only memory holds goes (mailbox keys, decrypted mails). Everything stored stays,
 * so the account's data is there again on signing back in.
 */
export function forgetMailSecrets(): void {
  clearPlaintextCache();
  dropAllMailboxKeys();
}

/**
 * Clear this device (account revoked or banned, or "Sign out and clear data on this device"):
 * forget all of it. The mail databases reopen empty if the page keeps running. If the page goes
 * away first, the next page start finishes the job (db/wipe-pending.ts).
 */
export async function wipeLocalMailData(): Promise<void> {
  markWipePending();
  forgetMailSecrets();
  const results = await Promise.allSettled([
    wipeMailBodies(),
    db.delete({ disableAutoOpen: false }),
    clearQueryCache(),
    // Copies of opened files left by an earlier version (Cache Storage, best effort; their index is an
    // "airsend-files-" database, deleted below)
    deleteUserCaches(),
    // Unfinished uploads: running ones stop, their sessions are aborted, their copies (OPFS) and queue go
    import("@/lib/upload/queue").then((m) => m.uploadManager.wipe()),
    // The support chat's conversations and form drafts (Web Storage)
    Promise.resolve(deleteUserStorage()).then((ok) => {
      if (!ok) throw new Error("support chat history was not deleted");
    }),
    // The workspace, tasks and files databases (and the API cache file itself)
    deleteUserDatabases(["airsend", "airsend-mailbody"]).then((ok) => {
      if (!ok) throw new Error("some databases were not deleted");
    }),
  ]);
  if (results.every((r) => r.status === "fulfilled")) clearWipePending();
}
