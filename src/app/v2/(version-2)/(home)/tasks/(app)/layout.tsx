"use client";

import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import CommandPalette from "../_components/command-palette";
import { useHoldPending } from "../_components/common/route-guard";
import { RouteError, RoutePending } from "../_components/common/route-states";
import { useAuth } from "../_components/providers/auth-provider/hooks/use-auth";
import { useStoredScope } from "../_components/providers/stored-scope";
import { TasksSessionContext } from "../_components/providers/tasks-session";
import SearchCommandMenu from "../_components/search-command-menu";
import { GlobalShortcuts } from "../_components/shortcuts/global-shortcuts";
import { useAccessRecheck } from "../_hooks/use-access-recheck";
import { useTrackSignup } from "../_hooks/use-track-signup";
import { useUserWebSocket } from "../_hooks/use-user-websocket";
import { setAccessBlock } from "../_lib/access-block";
import { authClient } from "../_lib/auth-client";
import { ensureSession, isSessionBootstrapError, type Session } from "../_lib/ensure-session";
import { toStoredScope } from "../_lib/stored-scope";
import { dropStoredScope, peekStoredScope, saveStoredScope } from "../_lib/stored-scope-store";

// Keeps the stored identity current: the verified user, the active workspace and the workspace names (never the
// session itself, see stored-scope.ts).
function RecordStoredScope({ session }: { session: Session }) {
  const { account } = useStoredScope();
  const { data: workspaces } = authClient.useListOrganizations();
  const user = session.user;
  const activeWorkspaceId = session.session.activeOrganizationId ?? null;

  useEffect(() => {
    if (!account) return;
    const previous = peekStoredScope(account);
    const sameUser = !!previous && previous.user.id === user.id;
    saveStoredScope(
      toStoredScope({
        account,
        user: user as { id: string; email: string; name: string; locale?: string | null },
        activeWorkspaceId,
        lastWorkspaceId: sameUser ? previous?.lastWorkspaceId : null,
        workspaces: workspaces ?? (sameUser ? previous?.workspaces : []),
      }),
    );
  }, [account, user, activeWorkspaceId, workspaces]);

  return null;
}

// `session` is null while the pages show the stored identity and the first session check is still out.
function SignedIn({ session, children }: { session: Session | null; children: ReactNode }) {
  useUserWebSocket();
  useTrackSignup(session?.user);
  const [searchOpen, setSearchOpen] = useState(false);
  return (
    <TasksSessionContext.Provider value={session}>
      {session ? <RecordStoredScope session={session} /> : null}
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
//
// On a return visit the pages open at once from the stored identity and data while the session is checked in the
// background. If the check finds no session (expired, revoked), the stored pages leave the screen at once and the
// flow above runs; a 403 shows the access screen and drops the stored Tasks data.
export default function AuthenticatedLayout({ children }: { children: ReactNode }) {
  const { data: loaded, isPending } = authClient.useSession();
  const { provisional } = useAuth();
  const { account, scope } = useStoredScope();
  const queryClient = useQueryClient();
  const [ensured, setEnsured] = useState<Session | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Set when the re-check after `@@AUTHZ_UPDATED` finds no session: the loaded one no longer counts.
  const [revoked, setRevoked] = useState(false);
  const current = revoked ? null : ((loaded as Session | null | undefined) ?? null);
  const session = current ?? ensured;
  const showStored = !session && provisional;
  const waiting = !session && !error && !showStored;

  useEffect(() => {
    if (isPending || current || ensured) return;
    let cancelled = false;
    ensureSession().then(
      (result) => {
        if (cancelled) return;
        setRevoked(false);
        setEnsured(result);
      },
      (reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason : new Error(String(reason)));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [isPending, current, ensured, attempt]);

  const onUnauthorized = useCallback(() => {
    setRevoked(true);
    setEnsured(null);
    setError(null);
    setAttempt((n) => n + 1);
  }, []);
  useAccessRecheck({ onUnauthorized });

  const forbidden = isSessionBootstrapError(error) && error.reason === "forbidden";
  const storedUserId = scope?.user.id ?? null;

  // Tasks access removed (403): the access screen replaces Tasks and this account's stored Tasks data goes.
  useEffect(() => {
    if (!forbidden) return;
    setAccessBlock("denied");
    queryClient.clear();
    void dropStoredScope(account, storedUserId);
  }, [forbidden, account, storedUserId, queryClient]);

  useHoldPending(waiting);

  if (forbidden) return null;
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
  if (showStored) return <SignedIn session={null}>{children}</SignedIn>;
  if (!session) return <RoutePending />;
  return <SignedIn session={session}>{children}</SignedIn>;
}
