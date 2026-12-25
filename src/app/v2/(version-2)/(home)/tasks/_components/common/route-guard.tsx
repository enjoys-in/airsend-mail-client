"use client";

import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useAuth } from "../providers/auth-provider/hooks/use-auth";
import { useTasksSession } from "../providers/tasks-session";
import type { Session } from "../../_lib/ensure-session";
import {
  isRouteRedirect,
  type TasksLocation,
  useLocation,
  useNavigate,
} from "../../_lib/navigation";
import type { User } from "../../_types/user";
import { RouteError, RoutePending } from "./route-states";

export type RouteGuardContext = {
  queryClient: QueryClient;
  /** The session of the signed-in user (null outside the signed-in pages). */
  session: Session | null;
  user: User | null | undefined;
  location: TasksLocation;
};

type Status = "pending" | "ready" | "redirecting" | { error: Error };

// How many pages are still waiting on a check. The AirSend sidebar panel shows its skeleton until
// this is zero (an empty panel afterwards means "this page has no sidebar").
let pendingCount = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Counts this component as "still loading" while `active` is true. */
export function useHoldPending(active: boolean) {
  useEffect(() => {
    if (!active) return;
    pendingCount += 1;
    for (const listener of listeners) listener();
    return () => {
      pendingCount -= 1;
      for (const listener of listeners) listener();
    };
  }, [active]);
}

/** True once no page is waiting on a check. */
export function usePendingSettled() {
  return useSyncExternalStore(
    subscribe,
    () => pendingCount === 0,
    () => false,
  );
}

/**
 * Runs a page's checks before it renders: redirects (throw `redirect(...)`), data that must be in
 * the cache first, access rules. Shows the pending state the first time, keeps the page on screen
 * while a re-run (`runKey` changed) is in flight, and shows the error state with a retry on failure.
 */
export function RouteGuard({
  check,
  runKey = "",
  waitForSession = true,
  children,
}: {
  check: (context: RouteGuardContext) => Promise<unknown> | unknown;
  /** Re-runs the check when it changes (e.g. the pathname, for a layout that guards its children). */
  runKey?: string;
  /**
   * While the pages show the stored identity (the session check is still out), the check waits for the session.
   * False for a check that needs no session (it gets `session: null` then).
   */
  waitForSession?: boolean;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const session = useTasksSession();
  const { user, provisional } = useAuth();
  const held = waitForSession && provisional;
  const location = useLocation();
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status>("pending");
  const [attempt, setAttempt] = useState(0);

  // The latest values, read when the check runs (it only re-runs on `runKey` / retry).
  const latest = useRef({ check, queryClient, session, user, location });
  latest.current = { check, queryClient, session, user, location };

  useEffect(() => {
    if (held) return;
    let cancelled = false;
    const { check: run, ...context } = latest.current;
    Promise.resolve()
      .then(() => run(context))
      .then(
        () => {
          if (!cancelled) setStatus("ready");
        },
        (error: unknown) => {
          if (cancelled) return;
          if (isRouteRedirect(error)) {
            setStatus("redirecting");
            void navigate({ ...error.options, replace: true });
            return;
          }
          setStatus({
            error: error instanceof Error ? error : new Error(String(error)),
          });
        },
      );
    return () => {
      cancelled = true;
    };
  }, [runKey, attempt, navigate, held]);

  useHoldPending(status === "pending" || status === "redirecting");

  if (typeof status === "object") {
    return (
      <RouteError
        error={status.error}
        reset={() => {
          setStatus("pending");
          setAttempt((n) => n + 1);
        }}
      />
    );
  }
  if (status === "ready") return children;
  return <RoutePending />;
}
