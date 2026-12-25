import Dexie, { type Table } from "dexie";
import { dehydrate, hydrate, type DehydratedState, type Query, type QueryClient } from "@tanstack/react-query";
import { findUnsafeField } from "@/lib/cache";
import { forgetRestored, markRestored } from "./query-restore-state";

interface Snapshot {
  key: string;
  savedAt: number;
  state: DehydratedState;
}

// Per-account user data: "clear this device" deletes it (the `airsend-workspace:` prefix, db/wipe-pending.ts).
export const TASKS_CACHE_DB_NAME = "airsend-workspace:tasks-cache";

class TasksCacheDB extends Dexie {
  snapshots!: Table<Snapshot, string>;

  constructor() {
    super(TASKS_CACHE_DB_NAME);
    this.version(1).stores({ snapshots: "key" });
  }
}

const PERSISTED_ROOTS = new Set([
  "tasks",
  "task",
  "task-relations",
  "projects",
  "project",
  "labels",
  "columns",
  "workspaces",
  "workspace",
  "workspace-users",
  "active-workspace-users",
  "workspace-user",
  "assigned-tasks",
  "activities",
  "notifications",
  "comments",
  "external-links",
  "time-entries",
  "custom-fields",
  "custom-field-values",
  "custom-field-filter-values",
  "workflow-rules",
  "workspace-roles",
  "workspace-capabilities",
  "workspace-activity",
  "workspace-status",
  "notification-preferences",
  "active-organization",
  "config",
  "billing",
  "current-user",
  "import-runs",
]);
// Left out on purpose: sessions, accounts, API keys, invitations and invite links, OAuth/MCP requests, integration
// settings (they can hold webhook URLs and tokens), calendar feeds (secret feed URLs), admin screens, public pages, search.

// Restored copies are shown at once and always refetched once on mount, so an old copy is only a starting point.
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const SAVE_DELAY_MS = 1500;
const MAX_ROWS_PER_QUERY = 5000;

let db: TasksCacheDB | null = null;

function getDb(): TasksCacheDB | null {
  if (typeof indexedDB === "undefined") return null;
  db ??= new TasksCacheDB();
  return db;
}

// Metadata only: a query whose answer carries a secret-looking field (token, password, API key…) or a presigned
// (expiring) URL is kept in memory and never written, same check as the shared API cache.
export function isPersistableQuery(queryKey: readonly unknown[], data: unknown): boolean {
  if (!PERSISTED_ROOTS.has(String(queryKey[0]))) return false;
  if (Array.isArray(data) && data.length > MAX_ROWS_PER_QUERY) return false;
  return findUnsafeField(data) === null;
}

function shouldPersist(query: Query): boolean {
  if (query.state.status !== "success") return false;
  return isPersistableQuery(query.queryKey, query.state.data);
}

// One restore per user and page: the identity provider starts it as soon as the stored identity is read (alongside
// the stylesheet), and the pages render without waiting for it; whatever the API answered first wins over it.
const restoring = new Map<string, Promise<void>>();

export function restoreQueryCacheOnce(client: QueryClient, userKey: string): Promise<void> {
  let pending = restoring.get(userKey);
  if (!pending) {
    pending = restoreQueryCache(client, userKey);
    restoring.set(userKey, pending);
  }
  return pending;
}

/** True once the restore of this user's snapshot has been started in this tab. */
export function isRestoreStarted(userKey: string): boolean {
  return restoring.has(userKey);
}

/** Forgets the restores done in this tab (the query cache was cleared for another user). */
export function forgetRestoredUsers(): void {
  restoring.clear();
}

/** Deletes a user's stored snapshot (another user on this account, or Tasks access removed). */
export async function dropQuerySnapshot(userKey: string): Promise<void> {
  restoring.delete(userKey);
  try {
    await getDb()?.snapshots.delete(userKey);
  } catch {
    return;
  }
}

export async function restoreQueryCache(client: QueryClient, userKey: string): Promise<void> {
  try {
    const store = getDb();
    if (!store) return;
    const snapshot = await store.snapshots.get(userKey);
    if (!snapshot || Date.now() - snapshot.savedAt > MAX_AGE_MS) return;
    const cache = client.getQueryCache();
    for (const q of snapshot.state.queries) {
      if (cache.get(q.queryHash)?.state.data === undefined) markRestored(q.queryHash);
    }
    hydrate(client, snapshot.state);
  } catch {
    return;
  }
}

export function startQueryPersistence(client: QueryClient, userKey: string): () => void {
  const store = getDb();
  if (!store) return () => undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const save = () => {
    try {
      const state = dehydrate(client, { shouldDehydrateQuery: shouldPersist });
      void store.snapshots.put({ key: userKey, savedAt: Date.now(), state }).catch(() => undefined);
    } catch {
      return;
    }
  };

  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "success") {
      forgetRestored(event.query.queryHash);
    }
    if (event.type === "updated" || event.type === "removed") {
      clearTimeout(timer);
      timer = setTimeout(save, SAVE_DELAY_MS);
    }
  });

  return () => {
    clearTimeout(timer);
    unsubscribe();
  };
}
