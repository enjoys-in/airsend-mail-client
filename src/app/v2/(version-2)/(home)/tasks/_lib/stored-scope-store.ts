import { cacheKey, getCached, keyPrefix, removeCached, setCached } from "@/lib/cache";
import { dropQuerySnapshot } from "./query-persist";
import {
  isUsableScope,
  normalizeAccount,
  type StoredTasksScope,
} from "./stored-scope";

// The stored identity lives in the shared API cache (`airsend-api-cache`) under `<account>::tasks:identity::`, so the
// cache's secret check runs on it, "clear this device" (`clearQueryCache`) deletes it and another AirSend account
// never reads it. The data it points to is the Tasks query snapshot (`airsend-workspace:tasks-cache`, see
// query-persist.ts), deleted by the same wipe.

export const TASKS_IDENTITY_NS = "tasks:identity";

const keyFor = (account: string) => cacheKey(account, TASKS_IDENTITY_NS);

// The last copy read or written per account, so pages that mount later (the dashboard redirect, the workspace
// fallbacks) read it synchronously.
const current = new Map<string, StoredTasksScope | null>();

export function peekStoredScope(account: string | null | undefined): StoredTasksScope | null {
  const owner = normalizeAccount(account);
  return owner ? (current.get(owner) ?? null) : null;
}

/** The latest copy this tab knows for the account (it may have been corrected or dropped since `fallback` was read). */
export function latestStoredScope(
  account: string | null | undefined,
  fallback: StoredTasksScope | null,
): StoredTasksScope | null {
  const owner = normalizeAccount(account);
  if (!owner) return null;
  return current.has(owner) ? (current.get(owner) ?? null) : fallback;
}

export async function loadStoredScope(
  account: string | null | undefined,
): Promise<StoredTasksScope | null> {
  const owner = normalizeAccount(account);
  if (!owner) return null;
  if (current.has(owner)) return current.get(owner) ?? null;
  try {
    const value = await getCached<StoredTasksScope>(keyFor(owner));
    const scope = isUsableScope(value, owner) ? value : null;
    if (!current.has(owner)) current.set(owner, scope);
    return current.get(owner) ?? null;
  } catch {
    return null;
  }
}

function sameScope(a: StoredTasksScope | null | undefined, b: StoredTasksScope) {
  return !!a && JSON.stringify(a) === JSON.stringify(b);
}

export function saveStoredScope(scope: StoredTasksScope): void {
  const owner = normalizeAccount(scope.account);
  if (!owner || !scope.user.id) return;
  if (sameScope(current.get(owner), scope)) return;
  current.set(owner, scope);
  void setCached(keyFor(owner), scope).catch(() => undefined);
}

/** Records the workspace just opened, so the next `/dashboard` goes straight to it. */
export function rememberWorkspace(account: string | null | undefined, workspaceId: string | null): void {
  const scope = peekStoredScope(account);
  if (!scope || scope.lastWorkspaceId === workspaceId) return;
  saveStoredScope({ ...scope, lastWorkspaceId: workspaceId });
}

/**
 * Forgets the account's stored identity and the Tasks data it points to (another user signed in on this account,
 * or Tasks access was removed). `userId`: also the snapshot of that Tasks user, when known.
 */
export async function dropStoredScope(
  account: string | null | undefined,
  userId?: string | null,
): Promise<void> {
  const owner = normalizeAccount(account);
  const stored = owner ? current.get(owner) : null;
  if (owner) current.set(owner, null);
  const users = new Set([userId, stored?.user.id].filter((id): id is string => !!id));
  await Promise.allSettled([
    owner ? removeCached(keyPrefix(owner, TASKS_IDENTITY_NS)) : Promise.resolve(),
    ...[...users].map((id) => dropQuerySnapshot(id)),
  ]);
}

/** Test hook: forget what was read in this tab. */
export function resetStoredScopeMemory(): void {
  current.clear();
}
