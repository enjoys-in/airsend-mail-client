import type { SessionUser } from "../_packages/auth/auth";
import { useMemo, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { serviceFetch } from "./service-unavailable";
import env from "../_packages/env/client";
import { getLastAccount } from "@/lib/api/last-account";
import {
	dropFilesScopeData,
	forgetIdentity,
	identityFromSession,
	readStoredIdentity,
	sessionFromIdentity,
	storeIdentity,
	type StorageRef,
	type StoredIdentity,
} from "./stored-identity";

/**
 * The signed-in AirSend user, as the files backend sees them. There is no Nimbus sign-in: the backend verifies the AirSend
 * `access_token` cookie (shared JWT secret) and answers `GET /api/auth/get-session` from it - the user, the session and the
 * user's organization, or `null` when there is no valid token.
 */
export type OrganizationRole = "owner" | "admin" | "member";

/** Storage is configured per organization. Only owners and admins (`canManageStorage`) may change it. */
export type Organization = {
	id: string;
	name: string;
	role: OrganizationRole;
	canManageStorage: boolean;
};

export type Session = {
	user: SessionUser & { defaultAccountId?: string | null; defaultProviderId?: string | null };
	session: { id: string; userId: string; expiresAt?: string | Date };
	organization?: Organization | null;
};

export const SESSION_QUERY_KEY = ["session"] as const;

export const ORG_ONLY_MESSAGE = "Files are available to organization accounts only.";

/**
 * Why files can't be opened, so the page can say what happened and what to do:
 *  - not_in_org        the account's domain is not under an organization
 *  - org_unconfirmed   the session came back without an `organization` field at all: the files service did not report one
 *                      (an older deployment), which is not the same as "you are not in an organization"
 *  - no_access         the organization has not given this account files
 *  - denied            any other refusal
 */
export type FilesAccessReason = "not_in_org" | "org_unconfirmed" | "no_access" | "denied";

/** The backend refused the request (403), or the session shows the account can't use files. */
export class FilesForbiddenError extends Error {
	readonly reason: FilesAccessReason;
	/** The backend's error code, shown under "Details" for support. */
	readonly code?: string;
	/** The signed-in address, when the session is known. */
	readonly email?: string;

	constructor(
		message: string = ORG_ONLY_MESSAGE,
		options: { reason?: FilesAccessReason; code?: string; email?: string } = {}
	) {
		super(message);
		this.name = "FilesForbiddenError";
		this.reason = options.reason ?? "not_in_org";
		this.code = options.code;
		this.email = options.email;
	}
}

/** Maps the backend's 403 code to a reason. */
export function reasonForCode(code: string | undefined): FilesAccessReason {
	if (!code) return "denied";
	if (code === "organization_required") return "not_in_org";
	if (code.endsWith("_scope_missing") || code.endsWith("_scope_insufficient")) return "no_access";
	return "denied";
}

/** Whose files the local cache holds: the signed-in address (lower-cased) and organization. */
export type FilesCacheScope = { email: string; orgId: string };

let cacheScope: FilesCacheScope | null = null;
/** The scope is the files backend's live answer, not the identity stored on this device. */
let scopeVerified = false;
/** The identity Files was opened with, stored or live (its storage pointer is updated as storages are opened). */
let identity: StoredIdentity | null = null;
/** The last live answer in this tab (memory only, never stored): useSession starts from it instead of a second wait. */
let liveSession: { session: Session; at: number } | null = null;
/** The files backend has answered (accepted, refused or signed out) in this page load: the stored identity is not used. */
let answered: false | "accepted" | "refused" | "signed_out" = false;

/** What the Files layout renders from before the live answer. */
export type FilesStart = {
	/** The stored identity has been looked up (it may be absent). */
	restored: boolean;
	/** The identity stored on this device, while the files backend has not answered yet (null once it has). */
	stored: StoredIdentity | null;
	/** `<email>/<org>` of the current scope ("" when none): the pages are mounted again when it changes. */
	scopeKey: string;
	/** Access is being checked again (the role or app access changed): nothing is shown meanwhile. */
	checking: boolean;
};

let start: FilesStart = { restored: false, stored: null, scopeKey: "", checking: false };
const startListeners = new Set<() => void>();
type ScopeListener = (prev: FilesCacheScope | null, next: FilesCacheScope | null, verified: boolean) => void;
const scopeListeners = new Set<ScopeListener>();

function setStart(changes: Partial<FilesStart>) {
	start = { ...start, ...changes };
	startListeners.forEach(l => l());
}

export const sameScope = (a: FilesCacheScope | null, b: FilesCacheScope | null) =>
	a === b || (!!a && !!b && a.email === b.email && a.orgId === b.orgId);

const scopeKeyOf = (scope: FilesCacheScope | null) => (scope ? `${scope.email}/${scope.orgId}` : "");

/**
 * The account and organization whose stored lists Files reads and writes: from the identity stored on this device at
 * start (so the lists show before any request), then from every live `get-session` answer. Null when there is none, or
 * after a refusal. Answers are only written once the live answer has confirmed it (filesScopeVerified).
 */
export function filesCacheScope(): FilesCacheScope | null {
	return cacheScope;
}

export function filesScopeVerified(): boolean {
	return scopeVerified && !!cacheScope;
}

/**
 * Called synchronously whenever the scope changes or is confirmed, before the session answer reaches the screens: the
 * Files layout drops another account's or organization's lists from memory, the list cache writes or discards answers
 * that came in before the confirmation.
 */
export function onFilesScopeChange(listener: ScopeListener): () => void {
	scopeListeners.add(listener);
	return () => {
		scopeListeners.delete(listener);
	};
}

function setScope(next: FilesCacheScope | null, verified: boolean) {
	const prev = cacheScope;
	cacheScope = next;
	scopeVerified = !!next && verified;
	scopeListeners.forEach(l => l(prev, next, scopeVerified));
	if (!sameScope(prev, next) || start.scopeKey !== scopeKeyOf(next)) setStart({ scopeKey: scopeKeyOf(next) });
}

let restoring: Promise<void> | null = null;

/** The address the last live answer in this tab was for. */
const liveEmail = () => liveSession?.session.user?.email?.trim().toLowerCase() ?? null;

/**
 * Files is opened (its layout mounts): what this tab still holds from an earlier visit is used only if it is for the
 * AirSend account signed in now. After a sign-out, or another account signing in without a page load, it is all
 * forgotten, so the next account never sees the previous one's identity, session or lists, and its own stored identity
 * is looked up again.
 */
export function beginFilesVisit(): void {
	const signedIn = getLastAccount();
	const held = cacheScope?.email ?? liveEmail();
	if (held ? held === signedIn : !start.restored) return;
	liveSession = null;
	answered = false;
	inFlight = null;
	restoring = null;
	identity = null;
	setScope(null, false);
	setStart({ restored: false, stored: null, checking: false });
}

/**
 * Once per page load: the identity stored for the AirSend account signed in here, so Files opens from the stored lists
 * at once. A live answer that came first wins.
 */
export function restoreFilesIdentity(read: () => Promise<StoredIdentity | null> = readStoredIdentity): Promise<void> {
	restoring ??= read()
		.catch(() => null)
		.then(stored => {
			if (stored && !answered) {
				identity = stored;
				setScope({ email: stored.email, orgId: stored.orgId }, false);
				setStart({ restored: true, stored });
				return;
			}
			// The backend answered before the stored identity was read: a refusal or sign-out applies to it too.
			if (stored && answered === "refused") void dropFilesScopeData({ email: stored.email, orgId: stored.orgId });
			else if (stored && answered === "signed_out") void forgetIdentity(stored.email);
			// Accepted for the same account and organization: keep the storage it last opened.
			else if (stored && identity && !identity.storage && sameScope(cacheScope, { email: stored.email, orgId: stored.orgId }))
				identity = { ...identity, storage: stored.storage };
			setStart({ restored: true });
		});
	return restoring;
}

export function useFilesStart(): FilesStart {
	return useSyncExternalStore(
		subscribeStart,
		() => start,
		() => SERVER_START
	);
}

const SERVER_START: FilesStart = { restored: false, stored: null, scopeKey: "", checking: false };

function subscribeStart(listener: () => void) {
	startListeners.add(listener);
	return () => {
		startListeners.delete(listener);
	};
}

/** The storage last opened (this device), for /v2/files to open it without waiting for the storage list. */
export function storedStorage(): StorageRef | null {
	return identity?.storage ?? null;
}

/** Remembers the storage just opened in the stored identity (only once the live answer confirmed who this is). */
export function rememberFilesStorage(ref: StorageRef): void {
	if (!identity) return;
	if (identity.storage?.providerId === ref.providerId && identity.storage.accountId === ref.accountId) return;
	identity = { ...identity, storage: { providerId: ref.providerId, accountId: ref.accountId } };
	if (filesScopeVerified()) void storeIdentity(identity);
}

/** Access is being checked again (see FilesAccessGate): the pages are hidden until it is done. */
export function setFilesAccessChecking(checking: boolean): void {
	if (start.checking !== checking) setStart({ checking });
}

/** Signed out (401, or an answer without a user): nothing stored is shown; the lists stay on the device for the account. */
function signedOut() {
	answered = "signed_out";
	liveSession = null;
	if (identity) void forgetIdentity(identity.email);
	identity = null;
	setScope(null, false);
	setStart({ stored: null });
}

/** Files was taken away (403, or no organization): the scope's stored lists, local copies and identity go. */
function refused() {
	answered = "refused";
	const prev = cacheScope;
	liveSession = null;
	if (prev) void dropFilesScopeData(prev);
	if (identity && identity.email !== prev?.email) void forgetIdentity(identity.email);
	identity = null;
	setScope(null, false);
	setStart({ stored: null });
}

function accepted(session: Session) {
	answered = "accepted";
	liveSession = { session, at: Date.now() };
	const prev = cacheScope;
	const next = identityFromSession(session, null);
	if (!next) return;
	const nextScope = { email: next.email, orgId: next.orgId };
	const same = sameScope(prev, nextScope) && identity?.email === next.email;
	// Another account or organization than the stored one: that identity is not the one signed in.
	if (identity && !same) void forgetIdentity(identity.email);
	identity = { ...next, storage: same ? (identity?.storage ?? null) : null };
	setScope(nextScope, true);
	void storeIdentity(identity);
	if (start.stored) setStart({ stored: null });
}

/**
 * Fetches the session. Resolves `null` when signed out (401); throws `FilesForbiddenError` on 403, `ServiceUnavailableError`
 * when the backend cannot be reached, and a plain Error for any other failure.
 */
export function getSession(): Promise<Session | null> {
	// One request at a time: callers that ask while one is running share its answer.
	if (!inFlight) inFlight = requestSession().finally(() => (inFlight = null));
	return inFlight;
}

let inFlight: Promise<Session | null> | null = null;

/** The next getSession asks again instead of sharing a request already running (access just changed). */
export function forgetSessionRequest(): void {
	inFlight = null;
}

async function requestSession(): Promise<Session | null> {
	// A backend that can't be reached throws here and changes nothing: the stored identity (if any) stays.
	const response = await serviceFetch(`${env.VITE_BACKEND_URL}/api/auth/get-session`, { credentials: "include" });
	if (response.status === 401) {
		signedOut();
		return null;
	}
	if (response.status === 403) {
		refused();
		const body = (await response.json().catch(() => null)) as { message?: string; code?: string } | null;
		throw new FilesForbiddenError(body?.message || ORG_ONLY_MESSAGE, {
			reason: reasonForCode(body?.code),
			code: body?.code,
		});
	}
	if (!response.ok) throw new Error(`Failed to load the session (${response.status})`);
	const data = (await response.json().catch(() => null)) as Session | null;
	const session = data?.user ? data : null;
	if (!session) signedOut();
	else if (!session.organization?.id) refused();
	else accepted(session);
	return session;
}

/** The live `get-session` query, as the access check sees it (no stored identity). */
export function useLiveSession() {
	const { data, isPending, error, refetch } = useQuery({
		queryKey: SESSION_QUERY_KEY,
		queryFn: getSession,
		// Start from the last live answer in this tab, so the role and organization show at once.
		initialData: () => (liveEmail() === getLastAccount() ? liveSession?.session : undefined),
		initialDataUpdatedAt: () => (liveEmail() === getLastAccount() ? liveSession?.at : undefined),
		// Fetched once per page load and shared by every screen: opening a page or a folder does not ask again. A role
		// change is checked at once (@@AUTHZ_UPDATED, see FilesAccessGate), and also when the window gets focus again (if
		// the answer is over 15s old), on Retry, and after storage is connected or the default changes (those invalidate
		// this query).
		staleTime: 15_000,
		refetchOnMount: false,
		refetchOnWindowFocus: true,
		refetchOnReconnect: false,
		retry: false,
	});
	return { data: data ?? null, isPending, error: error as Error | null, refetch };
}

/**
 * The session for the screens: the live answer, or until it comes the identity stored on this device (no session id or
 * expiry in it). The access check (FilesAccessGate) hides the pages when the live answer refuses.
 */
export function useSession() {
	const live = useLiveSession();
	const { stored } = useFilesStart();
	const storedSession = useMemo(() => (stored ? sessionFromIdentity(stored) : null), [stored]);
	const data = live.data ?? (live.error instanceof FilesForbiddenError ? null : storedSession);
	return { ...live, data, isPending: live.isPending && !data };
}

/** Tests only: back to a fresh page load. */
export function resetSessionStateForTests(): void {
	cacheScope = null;
	scopeVerified = false;
	identity = null;
	liveSession = null;
	answered = false;
	inFlight = null;
	restoring = null;
	start = { restored: false, stored: null, scopeKey: "", checking: false };
}

/** The user's organization and whether they may configure its storage (owner or admin). */
export function useOrganization() {
	const { data, isPending } = useSession();
	const organization = data?.organization ?? null;
	return { organization, canManageStorage: !!organization?.canManageStorage, isPending };
}
