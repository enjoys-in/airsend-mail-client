// What Tasks keeps on this device to open at once from the last visit: who the user was and which workspace they had
// open. Only the identity needed to pick the stored data and the default workspace — never the session (its id,
// token, expiry, IP or user agent), cookies, API keys, roles or anything else security-related. The session is
// always verified in the background; see `decideStoredScope` for what happens when it disagrees.

export type StoredWorkspace = {
  id: string;
  name: string;
  slug: string | null;
};

export type StoredTasksScope = {
  /** The AirSend account (lower-cased) this copy belongs to; another account never reads it. */
  account: string;
  user: {
    id: string;
    email: string;
    name: string;
    locale: string | null;
  };
  /** The workspace the session had active. */
  activeWorkspaceId: string | null;
  /** The workspace last opened; `/dashboard` goes straight there, and fresh data corrects it. */
  lastWorkspaceId: string | null;
  /** The workspaces the user is a member of (names for the sidebar and switcher until the API answers). */
  workspaces: StoredWorkspace[];
};

type SessionUserLike = {
  id: string;
  email?: string | null;
  name?: string | null;
  locale?: string | null;
};

type WorkspaceLike = {
  id: string;
  name?: string | null;
  slug?: string | null;
};

const MAX_WORKSPACES = 200;

const text = (value: unknown, max = 320): string =>
  typeof value === "string" ? value.slice(0, max) : "";

export function normalizeAccount(account: string | null | undefined): string | null {
  const value = account?.trim().toLowerCase();
  return value ? value : null;
}

/** Copies only the whitelisted, non-secret fields (whatever else the session or workspace objects carry). */
export function toStoredScope(input: {
  account: string;
  user: SessionUserLike;
  activeWorkspaceId?: string | null;
  lastWorkspaceId?: string | null;
  workspaces?: readonly WorkspaceLike[] | null;
}): StoredTasksScope {
  const workspaces = (input.workspaces ?? [])
    .filter((w) => w && typeof w.id === "string" && w.id)
    .slice(0, MAX_WORKSPACES)
    .map((w) => ({
      id: w.id,
      name: text(w.name, 200),
      slug: typeof w.slug === "string" ? w.slug.slice(0, 200) : null,
    }));
  return {
    account: normalizeAccount(input.account) ?? "",
    user: {
      id: input.user.id,
      email: text(input.user.email),
      name: text(input.user.name, 200),
      locale: typeof input.user.locale === "string" ? input.user.locale.slice(0, 35) : null,
    },
    activeWorkspaceId: input.activeWorkspaceId ?? null,
    lastWorkspaceId: input.lastWorkspaceId ?? null,
    workspaces,
  };
}

/** A stored copy is used only by the AirSend account it was saved for, and only when it is well-formed. */
export function isUsableScope(
  value: unknown,
  account: string | null | undefined,
): value is StoredTasksScope {
  const owner = normalizeAccount(account);
  if (!owner || !value || typeof value !== "object") return false;
  const scope = value as Partial<StoredTasksScope>;
  return (
    scope.account === owner &&
    !!scope.user &&
    typeof scope.user.id === "string" &&
    scope.user.id.length > 0 &&
    Array.isArray(scope.workspaces)
  );
}

/** The workspace `/dashboard` opens without waiting for the workspace list. */
export function rememberedWorkspaceId(scope: StoredTasksScope | null | undefined): string | null {
  if (!scope) return null;
  // The session's active workspace is what the lookups would pick; the last one opened covers a session without one.
  return scope.activeWorkspaceId ?? scope.lastWorkspaceId ?? null;
}

/**
 * The background session check's answer:
 * - `verified`: the session belongs to `userId`;
 * - `unauthorized`: no session / 401 (expired, revoked, signed out elsewhere);
 * - `forbidden`: 403, the account no longer has access to Tasks;
 * - `unreachable`: network error, 429 or 5xx (nothing is known about the session).
 */
export type SessionOutcome =
  | { kind: "verified"; userId: string }
  | { kind: "unauthorized" }
  | { kind: "forbidden" }
  | { kind: "unreachable" };

/**
 * What to do with the stored copy (and the pages drawn from it) once the session check answers:
 * - `keep`: same user, the stored pages stay and refresh from the API;
 * - `replace`: another user signed in: drop the stored copy and its data, start from the new user's;
 * - `block`: hide the stored pages at once (no stored rows visible) and go through sign-in as before;
 * - `deny`: show the access screen and drop the stored copy and its data.
 * An unreachable service blocks too (the retry state): nothing is shown that the session hasn't confirmed.
 */
export type ScopeDecision = "keep" | "replace" | "block" | "deny";

export function decideStoredScope(
  stored: StoredTasksScope | null | undefined,
  outcome: SessionOutcome,
): ScopeDecision {
  switch (outcome.kind) {
    case "verified":
      return stored && stored.user.id !== outcome.userId ? "replace" : "keep";
    case "unauthorized":
    case "unreachable":
      return "block";
    case "forbidden":
      return "deny";
  }
}

/** Classifies a better-auth `getSession` failure (it reports errors instead of throwing). */
export function sessionOutcomeFromStatus(status: number | undefined): SessionOutcome {
  const code = status ?? 0;
  if (code === 403) return { kind: "forbidden" };
  if (code === 0 || code === 429 || code >= 500) return { kind: "unreachable" };
  return { kind: "unauthorized" };
}

/** The outcome of a `getSession` answer: a session, no session (200 with null), or an error status. */
export function sessionOutcomeFromResult(
  result:
    | {
        data?: { user?: { id?: string | null } | null } | null;
        error?: { status?: number } | null;
      }
    | null
    | undefined,
): SessionOutcome {
  if (!result) return { kind: "unreachable" };
  const userId = result.data?.user?.id;
  if (userId) return { kind: "verified", userId };
  if (!result.error) return { kind: "unauthorized" };
  return sessionOutcomeFromStatus(result.error.status);
}

/** Whether the AirSend profile (`/me`) still grants Tasks: same rule as the host's `useFeatureAccess`. */
export function profileAllowsTasks(
  account:
    | {
        workspace?: { scopes?: string[] } | null;
        authz?: { apps?: { tasks?: { enabled?: boolean } | null } | null } | null;
      }
    | null
    | undefined,
  hasScope: (workspace: { scopes?: string[] } | null | undefined, feature: "tasks") => boolean,
): boolean | null {
  if (!account) return null;
  const tasks = account.authz?.apps?.tasks;
  return tasks ? !!tasks.enabled : hasScope(account.workspace, "tasks");
}

/** The stored copy without a workspace that the fresh workspace list no longer has. */
export function forgetWorkspace(scope: StoredTasksScope, workspaceId: string): StoredTasksScope {
  return {
    ...scope,
    activeWorkspaceId: scope.activeWorkspaceId === workspaceId ? null : scope.activeWorkspaceId,
    lastWorkspaceId: scope.lastWorkspaceId === workspaceId ? null : scope.lastWorkspaceId,
    workspaces: scope.workspaces.filter((w) => w.id !== workspaceId),
  };
}
