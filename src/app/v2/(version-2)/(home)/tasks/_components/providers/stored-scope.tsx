"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import queryClient from "../../_query-client";
import { restoreQueryCacheOnce } from "../../_lib/query-persist";
import type { StoredTasksScope } from "../../_lib/stored-scope";
import { loadStoredScope, peekStoredScope } from "../../_lib/stored-scope-store";

export type StoredScopeState = {
  /** The AirSend account Tasks is open for (lower-cased), or null before the profile is known. */
  account: string | null;
  /** The identity stored on the last visit of this account; null on a first visit or after it was dropped. */
  scope: StoredTasksScope | null;
  /** The stored identity has been looked up (found or not). */
  loaded: boolean;
};

type StoredScopeContextValue = StoredScopeState & {
  /** Stop using the stored identity in this tab (it was dropped). */
  forget: () => void;
};

export const StoredScopeContext = createContext<StoredScopeContextValue>({
  account: null,
  scope: null,
  loaded: true,
  forget: () => undefined,
});

export function useStoredScope(): StoredScopeContextValue {
  return useContext(StoredScopeContext);
}

// IndexedDB answers in a few milliseconds; a blocked database must not hold Tasks back.
const LOAD_TIMEOUT_MS = 800;

/**
 * Reads the stored identity of `account` while the Tasks stylesheet downloads, and starts restoring that user's
 * stored lists and boards at once, so the first page paints from them. Nothing waits for the session.
 */
export function useLoadStoredScope(account: string | null): StoredScopeContextValue {
  const [state, setState] = useState<StoredScopeState>(() => {
    const scope = peekStoredScope(account);
    return { account, scope, loaded: !account || !!scope };
  });

  useEffect(() => {
    if (!account) return;
    let cancelled = false;
    const finish = (scope: StoredTasksScope | null) => {
      if (cancelled) return;
      if (scope) void restoreQueryCacheOnce(queryClient, scope.user.id);
      setState((prev) =>
        prev.account === account && prev.loaded && prev.scope === scope
          ? prev
          : { account, scope, loaded: true },
      );
    };
    const timer = window.setTimeout(() => {
      setState((prev) => (prev.account === account && prev.loaded ? prev : { account, scope: null, loaded: true }));
    }, LOAD_TIMEOUT_MS);
    void loadStoredScope(account).then(finish, () => finish(null)).finally(() => window.clearTimeout(timer));
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [account]);

  // Another account (or none) than the one read: nothing stored applies until its own copy is read.
  const current = useMemo<StoredScopeState>(() => {
    if (state.account === account) return state;
    const scope = peekStoredScope(account);
    return { account, scope, loaded: !account || !!scope };
  }, [state, account]);

  const forget = useCallback(
    () => setState((prev) => ({ ...prev, scope: null, loaded: true })),
    [],
  );
  return useMemo(() => ({ ...current, forget }), [current, forget]);
}
