// ============================================================================
// Everything the browser keeps about the signed-in user's mail: the `airsend`
// database (mail lists, settings, drafts, contacts), the `airsend-mailbody`
// ciphertext cache, the in-memory keys and the decrypted mails in memory.
// ============================================================================

import { db } from "@/db";
import { wipeMailBodies } from "@/db/mail-body-cache";
import { clearPlaintextCache } from "./load-raw-mail";
import { dropAllMailboxKeys } from "./mail-keys";

/** Logout: forget all of it. The databases reopen empty if the page keeps running. */
export async function wipeLocalMailData(): Promise<void> {
  clearPlaintextCache();
  dropAllMailboxKeys();
  await Promise.all([wipeMailBodies(), db.delete({ disableAutoOpen: false }).catch(() => {})]);
}
