"use client";

import { type ReactNode, useEffect, useState } from "react";
import CommandPalette from "@tasks/_components/command-palette";
import { useHoldPending } from "@tasks/_components/common/route-guard";
import { RouteError, RoutePending } from "@tasks/_components/common/route-states";
import { TasksSessionContext } from "@tasks/_components/providers/tasks-session";
import SearchCommandMenu from "@tasks/_components/search-command-menu";
import { GlobalShortcuts } from "@tasks/_components/shortcuts/global-shortcuts";
import { useTrackSignup } from "@tasks/_hooks/use-track-signup";
import { useUserWebSocket } from "@tasks/_hooks/use-user-websocket";
import { authClient } from "@tasks/_lib/auth-client";
import { ensureSession, type Session } from "@tasks/_lib/ensure-session";

function SignedIn({ session, children }: { session: Session; children: ReactNode }) {
  useUserWebSocket();
  useTrackSignup(session.user);
  const [searchOpen, setSearchOpen] = useState(false);
  return (
    <TasksSessionContext.Provider value={session}>
      <GlobalShortcuts />
      {children}
      <CommandPalette />
      <SearchCommandMenu open={searchOpen} setOpen={setSearchOpen} />
    </TasksSessionContext.Provider>
  );
}

// Protects every signed-in page. There is no sign-in screen: the session loaded by the auth
// provider is used as is, a missing one is created silently (`ensureSession`), and if that fails
// the error state offers a retry.
export default function AuthenticatedLayout({ children }: { children: ReactNode }) {
  const { data: loaded, isPending } = authClient.useSession();
  const [ensured, setEnsured] = useState<Session | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);
  const session = (loaded as Session | null | undefined) ?? ensured;
  const waiting = !session && !error;

  useEffect(() => {
    if (isPending || loaded || ensured) return;
    let cancelled = false;
    ensureSession().then(
      (result) => {
        if (!cancelled) setEnsured(result);
      },
      (reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason : new Error(String(reason)));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [isPending, loaded, ensured, attempt]);

  useHoldPending(waiting);

  if (error && !session) {
    return (
      <RouteError
        error={error}
        reset={() => {
          setError(null);
          setAttempt((n) => n + 1);
        }}
      />
    );
  }
  if (!session) return <RoutePending />;
  return <SignedIn session={session}>{children}</SignedIn>;
}
