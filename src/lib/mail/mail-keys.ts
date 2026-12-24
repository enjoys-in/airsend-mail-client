// ============================================================================
// Mailbox PGP keys, in memory only. Each mailbox (own or shared) has its own
// keypair: fetched once per mailbox per page load from /mail-keys, the private
// key decrypted once and kept as an openpgp key object. Never persisted.
// ============================================================================

import * as openpgp from "openpgp";
import { instance } from "@/lib/api/api.instance";
import type { ApiResponse } from "@/lib/types";
import type { PGPKeyPair } from "@/lib/types/mail.interface";

interface MailKeysResponse {
  email: string;
  /** Passphrase of the private key. */
  k: string;
  open_pgp: PGPKeyPair;
  key_version: string;
}

export interface MailboxKey {
  mailbox: string;
  keyVersion: string;
  privateKey: openpgp.PrivateKey;
  publicKey: openpgp.Key;
}

const keys = new Map<string, Promise<MailboxKey>>();

async function fetchMailboxKey(mailbox: string): Promise<MailboxKey> {
  const { data } = await instance.get<ApiResponse<MailKeysResponse>>("/api/v1/mail-keys", {
    headers: { "X-Mailbox-Email": mailbox },
  });
  if (!data.success) throw new Error(data.message || "Could not load the mailbox keys");
  const { k, open_pgp, key_version } = data.result;
  const privateKey = await openpgp.decryptKey({
    privateKey: await openpgp.readPrivateKey({ armoredKey: open_pgp.privateKey }),
    passphrase: k,
  });
  const publicKey = await openpgp.readKey({ armoredKey: open_pgp.publicKey });
  return { mailbox, keyVersion: key_version, privateKey, publicKey };
}

/** The key of a mailbox, fetched on first use. A failed fetch is not kept, so the next call retries. */
export function getMailboxKey(mailbox: string): Promise<MailboxKey> {
  const existing = keys.get(mailbox);
  if (existing) return existing;
  const job = fetchMailboxKey(mailbox);
  keys.set(mailbox, job);
  job.catch(() => {
    if (keys.get(mailbox) === job) keys.delete(mailbox);
  });
  return job;
}

/** Forget one mailbox's key (key rotated, or access removed). */
export function dropMailboxKey(mailbox: string): void {
  keys.delete(mailbox);
}

/** Forget the keys of every mailbox not in `keep`. */
export function dropMailboxKeysExcept(keep: Set<string>): void {
  for (const mailbox of [...keys.keys()]) if (!keep.has(mailbox)) keys.delete(mailbox);
}

/** Forget every key (logout). */
export function dropAllMailboxKeys(): void {
  keys.clear();
}
