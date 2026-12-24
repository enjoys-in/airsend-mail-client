// ============================================================================
// Message history: the merge rules behind the local message cache.
//
// Pure functions with no IndexedDB or store access, so they can be tested on their own. The cache keeps, per
// conversation, an unbroken run of the server timeline: from the oldest message it holds up to the sync watermark.
// Every rule here keeps that true:
// - a delta (`?since=`) upserts what changed; deleted messages come back as soft-deleted rows and replace the old copy
// - a full page replaces the conversation (server truth wins); only local unsent copies survive
// - an older page is prepended, de-duplicated by id
// - caps trim from the oldest end, so the run stays unbroken
// ============================================================================

import type { ChatMessage, MessageAttachment } from "./chat-types";

/** Messages kept per conversation in IndexedDB. */
export const MESSAGES_PER_CONVERSATION = 2000;
/** Messages kept across all conversations; past this, least recently opened conversations are dropped first. */
export const MESSAGES_TOTAL = 50_000;
/** Messages put on screen when a conversation opens or one page is scrolled up. */
export const PAGE_SIZE = 100;
/** Delta rounds (200 changes each on the server) before a conversation counts as too far behind and is reloaded. */
export const MAX_DELTA_ROUNDS = 5;

export const isTempId = (id: string) => id.startsWith("temp-");

/** Milliseconds since the epoch of an ISO time, 0 when it does not parse. */
export function timeOf(iso: string | undefined): number {
  const t = Date.parse(iso ?? "");
  return Number.isFinite(t) ? t : 0;
}

/** Oldest first; same millisecond falls back to the id so the order never flips between renders. */
export function compareMessages(a: ChatMessage, b: ChatMessage): number {
  return timeOf(a.createdAt) - timeOf(b.createdAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export function sortMessages(list: ChatMessage[]): ChatMessage[] {
  return [...list].sort(compareMessages);
}

/** Local-only copies: optimistic sends and outbox entries the server has not confirmed. */
export function isLocalOnly(m: ChatMessage): boolean {
  return isTempId(m.id) || !!m.sendStatus;
}

/** The outbox's stand-in for a file still being uploaded (replaced by the real attachment once it is stored). */
export const isLocalAttachment = (a: MessageAttachment) => a.id.startsWith("local-");

/** Attachments of `prev` the server copy lacks yet (uploads still in flight), so a refresh does not hide them. */
function withPendingAttachments(server: ChatMessage, prev: ChatMessage | undefined): ChatMessage {
  if (!prev) return server;
  const missing = prev.attachments.filter((a) => a.fileId && !server.attachments.some((x) => x.fileId === a.fileId));
  return missing.length ? { ...server, attachments: [...server.attachments, ...missing] } : server;
}

/**
 * Applies a delta: every incoming message replaces the copy with the same id (edits, deletes, pins, reactions) or is
 * added. Nothing is removed, because a delta only lists what changed.
 */
export function applyDelta(local: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  if (!incoming.length) return local;
  const byId = new Map(local.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, withPendingAttachments(m, byId.get(m.id)));
  return sortMessages([...byId.values()]);
}

/**
 * Replaces a conversation with a full server page. Server truth wins: cached messages it does not list are dropped
 * (they could sit on the far side of a gap). Unsent local copies, and messages whose upload is still in flight, stay.
 */
export function replaceWithPage(local: ChatMessage[], page: ChatMessage[]): ChatMessage[] {
  const localById = new Map(local.map((m) => [m.id, m]));
  const merged = page.map((m) => withPendingAttachments(m, localById.get(m.id)));
  const pageIds = new Set(page.map((m) => m.id));
  const oldest = page.length ? timeOf(sortMessages(page)[0].createdAt) : 0;
  const kept = local.filter(
    (m) =>
      !pageIds.has(m.id) &&
      (isLocalOnly(m) || (m.attachments.some(isLocalAttachment) && timeOf(m.createdAt) >= oldest)),
  );
  return sortMessages([...merged, ...kept]);
}

/** Adds an older page under what is loaded; a message already loaded keeps its (newer) local copy. */
export function prependOlder(local: ChatMessage[], older: ChatMessage[]): ChatMessage[] {
  if (!older.length) return local;
  const have = new Set(local.map((m) => m.id));
  return sortMessages([...older.filter((m) => !have.has(m.id)), ...local]);
}

/** The oldest message the server has, the anchor for the next older page (null when none is loaded). */
export function oldestServerMessage(list: ChatMessage[]): ChatMessage | null {
  let oldest: ChatMessage | null = null;
  for (const m of list) {
    if (isLocalOnly(m)) continue;
    if (!oldest || compareMessages(m, oldest) < 0) oldest = m;
  }
  return oldest;
}

/**
 * The `since` to ask the server with after `incoming` arrived: the newest change seen, minus 1 ms so a change in the
 * same millisecond is not skipped (the server answers with `updated_at > since`; re-sent rows are harmless).
 */
export function nextWatermark(prev: string | null, incoming: ChatMessage[]): string | null {
  let max = timeOf(prev ?? undefined);
  for (const m of incoming) {
    if (isLocalOnly(m)) continue;
    const t = Math.max(timeOf(m.updatedAt), timeOf(m.createdAt)) - 1;
    if (t > max) max = t;
  }
  return max ? new Date(max).toISOString() : prev;
}

/** Adds or removes one user's reaction. */
export function applyReaction(m: ChatMessage, emoji: string, user: string, add: boolean): ChatMessage {
  const me = user.toLowerCase();
  const has = (ids: string[]) => ids.some((u) => u.toLowerCase() === me);
  const current = m.reactions.find((r) => r.emoji === emoji);
  if (add) {
    if (current && has(current.userIds)) return m;
    const reactions = current
      ? m.reactions.map((r) => (r.emoji === emoji ? { ...r, count: r.count + 1, userIds: [...r.userIds, user] } : r))
      : [...m.reactions, { emoji, count: 1, userIds: [user] }];
    return { ...m, reactions };
  }
  if (!current || !has(current.userIds)) return m;
  const reactions = m.reactions
    .map((r) =>
      r.emoji === emoji ? { ...r, count: r.count - 1, userIds: r.userIds.filter((u) => u.toLowerCase() !== me) } : r,
    )
    .filter((r) => r.count > 0);
  return { ...m, reactions };
}

const SIGNED_URL = /[?&](x-amz-signature|x-amz-credential|signature|sig|token|expires|se)=/i;

function storableAttachment(a: MessageAttachment): MessageAttachment {
  // Object URLs die with the page, progress is live state, and signed links expire: none of them belong on disk.
  const rest = { ...a, url: SIGNED_URL.test(a.url) ? "" : a.url };
  delete rest.previewUrl;
  delete rest.uploadProgress;
  return rest;
}

const needsCleaning = (a: MessageAttachment) =>
  isLocalAttachment(a) || !!a.previewUrl || a.uploadProgress !== undefined || SIGNED_URL.test(a.url);

/**
 * The copy of a message that is written to IndexedDB: metadata only, nothing that expires or lives in memory. Upload
 * stand-ins are left out too; the outbox puts them back on start while the upload is still pending.
 */
export function storableMessage(m: ChatMessage): ChatMessage {
  if (!m.attachments.some(needsCleaning)) return m;
  return { ...m, attachments: m.attachments.filter((a) => !isLocalAttachment(a)).map(storableAttachment) };
}

export interface StoredRef {
  id: string;
  at: number;
}

/** Ids to delete so a conversation keeps only its newest `cap` messages. */
export function trimConversation(rows: StoredRef[], cap = MESSAGES_PER_CONVERSATION): string[] {
  if (rows.length <= cap) return [];
  const sorted = [...rows].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  return sorted.slice(0, rows.length - cap).map((r) => r.id);
}

export interface ConversationUsage {
  scope: string;
  count: number;
  lastOpened: number;
}

/**
 * Conversations to drop, least recently opened first, until the total fits `cap`. `protect` (the open conversations)
 * are never dropped, even if that leaves the total over the cap.
 */
export function evictConversations(usage: ConversationUsage[], cap = MESSAGES_TOTAL, protect: Set<string> = new Set()): string[] {
  let total = usage.reduce((n, u) => n + u.count, 0);
  if (total <= cap) return [];
  const out: string[] = [];
  for (const u of [...usage].sort((a, b) => a.lastOpened - b.lastOpened)) {
    if (total <= cap) break;
    if (protect.has(u.scope) || !u.count) continue;
    out.push(u.scope);
    total -= u.count;
  }
  return out;
}
