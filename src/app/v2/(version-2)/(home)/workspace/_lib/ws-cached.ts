// ============================================================================
// Workspace reads on the shared stale-while-revalidate cache (@/lib/cache).
//
// For the reads the workspace-cache mirror does not cover (it holds teams,
// channels, members, DMs, messages, notifications and team files). The stored
// copy is applied at once, the API is asked in the background, and its answer
// is applied again when it differs. Raw server payloads are stored; callers
// map them when applying, so a client-side shape change never needs a cache
// version bump. Keys are per account: `<email>::workspace:<ns>::<params>`.
// ============================================================================

import { cacheKey, cachedFetch, keyPrefix, removeCached, updateCached } from "@/lib/cache";

export const WS_NS = "workspace:";

/** Cache key of a workspace read for the account `email`; null before sign-in. */
export function wsKey(email: string, ns: string, params?: unknown): string | null {
  const scope = (email || "").trim().toLowerCase();
  return scope ? cacheKey(scope, `${WS_NS}${ns}`, params) : null;
}

export interface CachedReadOptions {
  /** A copy the API confirmed this recently is not re-asked. Default 0 (always revalidate). */
  staleTime?: number;
  /** Skip the stored copy and wait for the API (after a change that makes it wrong). */
  force?: boolean;
}

/**
 * Resolves with the stored copy at once (mapped and applied), asking the API in the background and applying its
 * answer again when it differs. Without a stored copy (or before sign-in, with no key) it waits for the API, and
 * rejects when that fails. A failed background check keeps the stored copy.
 */
export function cachedValue<R, T>(
  email: string,
  ns: string,
  params: unknown,
  fetch: () => Promise<R>,
  map: (raw: R) => T,
  apply: (value: T, source: "cache" | "network") => void,
  options: CachedReadOptions = {},
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let first = true;
    const onData = (raw: R, source: "cache" | "network") => {
      const value = map(raw);
      apply(value, source);
      if (first) {
        first = false;
        resolve(value);
      }
    };
    const key = wsKey(email, ns, params);
    if (!key) {
      fetch().then((raw) => onData(raw, "network"), reject);
      return;
    }
    cachedFetch<R>(key, () => fetch(), { staleTime: options.staleTime, force: options.force, onData }).catch(reject);
  });
}

/** `cachedValue` for callers that only apply the data; failures go to `onError` instead of rejecting. */
export async function cachedRead<R>(
  email: string,
  ns: string,
  params: unknown,
  fetch: () => Promise<R>,
  apply: (data: R, source: "cache" | "network") => void,
  options: CachedReadOptions & { onError?: (err: unknown) => void } = {},
): Promise<void> {
  try {
    await cachedValue(email, ns, params, fetch, (raw: R) => raw, apply, options);
  } catch (err) {
    options.onError?.(err);
  }
}

/** Patches a stored read after a local change (optimistic edit, socket event); a missing copy stays missing. */
export function patchCachedRead<T>(email: string, ns: string, params: unknown, fn: (current: T) => T): void {
  const key = wsKey(email, ns, params);
  if (!key) return;
  void updateCached<T>(key, (current) => (current === undefined ? undefined : fn(current))).catch(() => undefined);
}

/** Drops every stored copy of one read kind (e.g. after a role change), so the next read waits for the API. */
export function dropCachedReads(email: string, ns: string): void {
  const scope = (email || "").trim().toLowerCase();
  if (!scope) return;
  void removeCached(keyPrefix(scope, `${WS_NS}${ns}`)).catch(() => undefined);
}
