// ============================================================================
// Raw MIME of a mail, decrypted on the client. Shared by the mail view and the
// mail list (RSVP chip). Lookup order:
//   1. in-memory plaintext LRU (a few recent mails, cleared on logout/account switch)
//   2. IndexedDB `airsend-mailbody` (PGP ciphertext only, see db/mail-body-cache.ts)
//   3. get-encoded-mail ?keys=0&thread=0 (with If-None-Match when a copy exists)
// Keys stay in memory (mail-keys.ts). Drafts are never cached.
// ============================================================================

import * as openpgp from "openpgp";
import { isAxiosError, type AxiosResponse } from "axios";
import { instance } from "@/lib/api/api.instance";
import { getActiveMailbox } from "@/lib/api/mailbox-context";
import { airsendDB } from "@/db";
import { deleteBodies, deleteMailboxBodies, getBody, pruneMailboxBodies, putBody, type MailBodyEntry } from "@/db/mail-body-cache";
import type { ApiResponse } from "@/lib/types";
import { dropMailboxKey, dropMailboxKeysExcept, getMailboxKey } from "./mail-keys";

/** get-encoded-mail with ?keys=0&thread=0. */
interface EncodedBody {
  /** Armored PGP message; for a draft, the draft's plain HTML/text. */
  chiper_text: string;
  key_version: string;
  folder?: string;
  is_draft?: boolean;
  rev: string | number;
}

/** The API has no such mail (anymore) in this mailbox. */
export class MailNotFoundError extends Error {}

// ─── In-memory plaintext LRU ───

const LRU_MAX_ENTRIES = 30;
const LRU_MAX_BYTES = 20 * 1024 * 1024;
const plaintext = new Map<string, string>();
let plaintextBytes = 0;
const sizeOf = (raw: string) => raw.length * 2; // UTF-16 in memory

function lruGet(key: string): string | undefined {
  const raw = plaintext.get(key);
  if (raw === undefined) return undefined;
  plaintext.delete(key);
  plaintext.set(key, raw); // most recent last
  return raw;
}

function lruDelete(key: string) {
  const raw = plaintext.get(key);
  if (raw === undefined) return;
  plaintext.delete(key);
  plaintextBytes -= sizeOf(raw);
}

function lruSet(key: string, raw: string) {
  if (sizeOf(raw) > LRU_MAX_BYTES) return;
  lruDelete(key);
  plaintext.set(key, raw);
  plaintextBytes += sizeOf(raw);
  while (plaintext.size > LRU_MAX_ENTRIES || plaintextBytes > LRU_MAX_BYTES) {
    const oldest = plaintext.keys().next().value as string;
    lruDelete(oldest);
  }
}

/** Drop every decrypted mail held in memory (logout, account switch). */
export function clearPlaintextCache(): void {
  plaintext.clear();
  plaintextBytes = 0;
}

// ─── Lookup ───

/** The mailbox on screen: the shared mailbox being viewed, else the account's own. */
export function currentMailbox(): string {
  return (getActiveMailbox() || airsendDB.getMailAccount() || "").toLowerCase();
}

const cacheKey = (mailbox: string, messageId: string) => `${mailbox}|${messageId}`;
const etagOf = (keyVersion: string, rev: string | number) => `W/"${keyVersion}:${rev}"`;
const inFlight = new Map<string, Promise<string>>();
/** Copies already re-checked with the API this page load. */
const revalidated = new Set<string>();

/** A draft body is plain HTML/text: wrap it so it parses like any other mail. */
function draftAsMime(body: string): string {
  return `MIME-Version: 1.0\r\nContent-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n${body}`;
}

async function decryptBody(mailbox: string, armored: string, keyVersion: string): Promise<string> {
  let key = await getMailboxKey(mailbox);
  if (keyVersion && key.keyVersion !== keyVersion) {
    // The mailbox key changed since the keys were fetched
    dropMailboxKey(mailbox);
    key = await getMailboxKey(mailbox);
  }
  const { data, signatures } = await openpgp.decrypt({
    message: await openpgp.readMessage({ armoredMessage: armored }),
    verificationKeys: key.publicKey,
    decryptionKeys: key.privateKey,
  });
  await signatures[0].verified;
  return data.toString();
}

async function fetchBody(mailbox: string, messageId: string, cached?: MailBodyEntry) {
  const headers: Record<string, string> = {};
  if (mailbox) headers["X-Mailbox-Email"] = mailbox;
  if (cached) headers["If-None-Match"] = etagOf(cached.key_version, cached.rev);
  let response: AxiosResponse<ApiResponse<EncodedBody>>;
  try {
    response = await instance.get<ApiResponse<EncodedBody>>(
      `/api/v1/get-encoded-mail/${encodeURIComponent(messageId)}?keys=0&thread=0`,
      { headers, validateStatus: (status) => (status >= 200 && status < 300) || status === 304 },
    );
  } catch (error) {
    const message = isAxiosError(error) ? (error.response?.data as ApiResponse<unknown> | undefined)?.message : undefined;
    if (message?.includes("No data found")) throw new MailNotFoundError(message);
    throw error;
  }
  if (response.status === 304) return null;
  const { data } = response;
  if (!data.success) {
    if (data.message?.includes("No data found")) throw new MailNotFoundError(data.message);
    throw new Error(data.message || "Could not load the mail");
  }
  return data.result;
}

/** Store a fetched body (never a draft) and return its raw MIME. */
async function fromNetwork(mailbox: string, messageId: string, body: EncodedBody): Promise<string> {
  if (body.is_draft) return draftAsMime(body.chiper_text);
  const raw = await decryptBody(mailbox, body.chiper_text, body.key_version);
  void putBody({ mailbox, message_id: messageId, chiper_text: body.chiper_text, key_version: body.key_version, rev: body.rev });
  return raw;
}

/** Re-check a stored copy once per page load; a changed body replaces it for the next open. */
function revalidate(mailbox: string, messageId: string, cached: MailBodyEntry) {
  const key = cacheKey(mailbox, messageId);
  if (revalidated.has(key)) return;
  revalidated.add(key);
  void fetchBody(mailbox, messageId, cached)
    .then(async (body) => {
      if (!body) return;
      lruDelete(key);
      if (body.is_draft) await deleteBodies(mailbox, [messageId]);
      else await fromNetwork(mailbox, messageId, body).then((raw) => lruSet(key, raw));
    })
    .catch((error) => {
      if (error instanceof MailNotFoundError) void forgetMails(mailbox, [messageId]);
    });
}

async function load(mailbox: string, messageId: string): Promise<string> {
  const key = cacheKey(mailbox, messageId);
  const cached = await getBody(mailbox, messageId);
  if (cached) {
    const { keyVersion } = await getMailboxKey(mailbox);
    if (cached.key_version === keyVersion) {
      try {
        const raw = await decryptBody(mailbox, cached.chiper_text, cached.key_version);
        lruSet(key, raw);
        revalidate(mailbox, messageId, cached);
        return raw;
      } catch {
        // unreadable copy: fetched again below
      }
    }
    // Encrypted for an older key, or unreadable
    await deleteBodies(mailbox, [messageId]);
  }

  const body = await fetchBody(mailbox, messageId);
  if (!body) throw new Error("Could not load the mail");
  const raw = await fromNetwork(mailbox, messageId, body);
  if (!body.is_draft) lruSet(key, raw);
  return raw;
}

/** Raw MIME of a mail in the mailbox on screen: from memory, IndexedDB, or the API. */
export function loadRawMail(messageId: string, mailbox: string = currentMailbox()): Promise<string> {
  const key = cacheKey(mailbox, messageId);
  const hit = lruGet(key);
  if (hit !== undefined) return Promise.resolve(hit);

  const pending = inFlight.get(key);
  if (pending) return pending;

  const job = load(mailbox, messageId).finally(() => inFlight.delete(key));
  inFlight.set(key, job);
  return job;
}

// ─── Invalidation ───

/** These mails are gone for good (`mail.purged`): drop their copies. */
export async function forgetMails(mailbox: string, messageIds: string[]): Promise<void> {
  const box = mailbox.toLowerCase();
  for (const id of messageIds) lruDelete(cacheKey(box, id));
  await deleteBodies(box, messageIds);
}

/** Drop everything held for a mailbox (deleted, or shared access removed). */
export async function forgetMailbox(mailbox: string): Promise<void> {
  const box = mailbox.toLowerCase();
  for (const key of [...plaintext.keys()]) if (key.startsWith(`${box}|`)) lruDelete(key);
  dropMailboxKey(box);
  await deleteMailboxBodies(box);
}

/**
 * Keep only the mailboxes the user can still open (their accounts and the shared mailboxes listed for
 * them): everything held for any other mailbox, e.g. a shared mailbox whose access was removed, goes.
 */
export async function keepOnlyMailboxes(mailboxes: string[]): Promise<void> {
  const keep = new Set(mailboxes.filter(Boolean).map((m) => m.toLowerCase()));
  if (keep.size === 0) return;
  for (const key of [...plaintext.keys()]) if (!keep.has(key.slice(0, key.indexOf("|")))) lruDelete(key);
  dropMailboxKeysExcept(keep);
  await pruneMailboxBodies([...keep]);
}
