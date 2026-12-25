"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { useStore } from "react-redux";
import { useSocketEvent } from "@/hooks/use-socket-event";
import { SocketEventConstants } from "@/lib/sockets/socket-constants";
import { hasAccess } from "@/lib/workspace-utils";
import type { RootState } from "@/store";
import { useStoredScope } from "../_components/providers/stored-scope";
import { setAccessBlock } from "../_lib/access-block";
import { recheckAccess } from "../_lib/access-recheck";
import { authClient } from "../_lib/auth-client";
import { profileAllowsTasks, sessionOutcomeFromResult } from "../_lib/stored-scope";
import { dropStoredScope } from "../_lib/stored-scope-store";

// Queries that carry the user's role and what it allows in the workspace.
const ROLE_QUERY_ROOTS = new Set([
  "workspace-user",
  "workspace-capabilities",
  "workspace-roles",
  "active-workspace-users",
  "workspace-users",
]);

const PROFILE_WAIT_MS = 10_000;

type ProfileStore = { getState: () => RootState; subscribe: (listener: () => void) => () => void };

// SocketContext refreshes the AirSend profile (`/me`) on the same event; wait for that answer and read whether it
// still grants Tasks. Null when it doesn't come in time (the host replaces Tasks on its own when it does).
function waitForProfile(store: ProfileStore): Promise<boolean | null> {
  return new Promise((resolve) => {
    let done = false;
    let unsubscribe: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      if (done) return;
      const accounts = store.getState().accounts;
      if (accounts?.loading) return;
      done = true;
      unsubscribe?.();
      clearTimeout(timer);
      resolve(profileAllowsTasks(accounts?.currAccount, hasAccess));
    };
    // One tick, so the profile request SocketContext starts for this event is under way first.
    setTimeout(() => {
      unsubscribe = store.subscribe(check);
      timer = setTimeout(() => {
        if (done) return;
        done = true;
        unsubscribe?.();
        resolve(null);
      }, PROFILE_WAIT_MS);
      check();
    }, 0);
  });
}

/**
 * `@@AUTHZ_UPDATED` from the AirSend socket (a role or the app access changed): the Tasks pages go behind a blocking
 * "checking access" overlay until the session, the app access and the workspace role are verified again; then the
 * rows on screen refresh from the API, or the access screen replaces Tasks and the stored data is dropped.
 */
export function useAccessRecheck({ onUnauthorized }: { onUnauthorized: () => void }) {
  const queryClient = useQueryClient();
  const store = useStore<RootState>();
  const { account } = useStoredScope();
  const running = useRef<Promise<unknown> | null>(null);
  const again = useRef(false);

  const run = useCallback(function check() {
    // An event while a check runs: check once more after it, with the newest state.
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = recheckAccess({
      setBlock: setAccessBlock,
      verifySession: async () =>
        sessionOutcomeFromResult(
          await authClient
            .getSession({ query: { disableCookieCache: true } })
            .catch(() => null),
        ),
      profileAllowsTasks: () => waitForProfile(store),
      refreshRole: async () => {
        for (const signal of ["$sessionSignal", "$listOrg", "$activeOrgSignal"]) {
          authClient.$store.notify(signal);
        }
        await queryClient.invalidateQueries({
          predicate: (query) => ROLE_QUERY_ROOTS.has(String(query.queryKey[0])),
        });
      },
      refreshRows: () => {
        void queryClient.invalidateQueries();
      },
      dropStoredData: async () => {
        queryClient.clear();
        await dropStoredScope(account);
      },
      onUnauthorized,
    }).finally(() => {
      running.current = null;
      if (again.current) {
        again.current = false;
        check();
      }
    });
  }, [account, onUnauthorized, queryClient, store]);

  useSocketEvent(SocketEventConstants.AUTHZ_UPDATED, run);
}
