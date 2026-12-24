"use client";

// Files other people in the organization shared with the signed-in user (files service). The stored list shows at
// once (ws-cached); the files service is asked meanwhile and its answer replaces it.

import { useCallback, useEffect, useRef, useState } from "react";
import { filesErrorMessage, listSharedWithMe, type SharedWithMe } from "./files-api";
import { useChatStore } from "./chat-store";
import { cachedValue } from "./ws-cached";

export function useSharedWithMe(enabled: boolean) {
  const [items, setItems] = useState<SharedWithMe[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Loaded at least once (auto refresh only reloads a list that was opened). */
  const [loaded, setLoaded] = useState(false);
  const loadedRef = useRef(false);
  const email = useChatStore((s) => s.currentUserId);

  /** Resolves to false when the request failed (the error is kept in `error`). `force` waits for the server. */
  const reload = useCallback(async (force = false) => {
    setLoading(!loadedRef.current || force);
    setError(null);
    try {
      await cachedValue(email, "shared-with-me", undefined, listSharedWithMe, (v) => v, (v) => {
        setItems(v);
        loadedRef.current = true;
        setLoaded(true);
      }, { force });
      return true;
    } catch (err) {
      setError(filesErrorMessage(err, "Could not load files shared with you"));
      return false;
    } finally {
      setLoading(false);
    }
  }, [email]);

  useEffect(() => {
    if (enabled && !loadedRef.current) void reload();
  }, [enabled, reload]);

  return { items, loading, error, loaded, reload };
}
