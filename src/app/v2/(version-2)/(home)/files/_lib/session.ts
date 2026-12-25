import type { SessionUser } from "@/app/v2/(version-2)/(home)/files/_packages/auth/auth";
import { useQuery } from "@tanstack/react-query";
import { serviceFetch } from "@/app/v2/(version-2)/(home)/files/_lib/service-unavailable";
import env from "@/app/v2/(version-2)/(home)/files/_packages/env/client";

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

/** Whose files the local cache holds: the signed-in address and organization, from the files backend's last answer. */
export type FilesCacheScope = { email: string; orgId: string };

let cacheScope: FilesCacheScope | null = null;
/** The last live answer in this tab (memory only, never stored): useSession starts from it instead of a second wait. */
let liveSession: { session: Session; at: number } | null = null;

/**
 * Set only by a live `get-session` answer (never from the cache) and cleared by a refusal, so cached listings are stored
 * and read under the account and organization the backend just confirmed. A backend that can't be reached leaves it as
 * it was: the access check itself still fails and shows "Service is not available".
 */
export function filesCacheScope(): FilesCacheScope | null {
	return cacheScope;
}

function setCacheScope(session: Session | null) {
	liveSession = session ? { session, at: Date.now() } : null;
	const email = session?.user?.email?.trim();
	const orgId = session?.organization?.id;
	cacheScope = email && orgId ? { email, orgId } : null;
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

/**
 * The session for this page load: the last live answer when there is one, else a fetch (shared with any running one).
 * The access check runs on every navigation, so it reads this instead of asking the backend again on each click. The
 * answer is renewed by useSession's refetch (window focus, storage changes) and dropped by a refusal or a sign-out, after
 * which the next check fetches again (that is also how Retry works).
 */
export function loadSession(): Promise<Session | null> {
	return liveSession ? Promise.resolve(liveSession.session) : getSession();
}

async function requestSession(): Promise<Session | null> {
	const response = await serviceFetch(`${env.VITE_BACKEND_URL}/api/auth/get-session`, { credentials: "include" });
	if (!response.ok) setCacheScope(null);
	if (response.status === 401) return null;
	if (response.status === 403) {
		const body = (await response.json().catch(() => null)) as { message?: string; code?: string } | null;
		throw new FilesForbiddenError(body?.message || ORG_ONLY_MESSAGE, {
			reason: reasonForCode(body?.code),
			code: body?.code,
		});
	}
	if (!response.ok) throw new Error(`Failed to load the session (${response.status})`);
	const data = (await response.json().catch(() => null)) as Session | null;
	const session = data?.user ? data : null;
	setCacheScope(session);
	return session;
}

export function useSession() {
	const { data, isPending, error, refetch } = useQuery({
		queryKey: SESSION_QUERY_KEY,
		queryFn: getSession,
		// The access check has just fetched it live: start from that answer, so the role and organization show at once.
		initialData: () => liveSession?.session,
		initialDataUpdatedAt: () => liveSession?.at,
		// Fetched once per page load and shared by every screen: opening a page or a folder does not ask again. A role
		// change (published by airsend-api) is picked up when the window gets focus again (if the answer is over 15s old),
		// on Retry, and after storage is connected or the default changes (those invalidate this query).
		staleTime: 15_000,
		refetchOnMount: false,
		refetchOnWindowFocus: true,
		refetchOnReconnect: false,
		retry: false,
	});
	return { data: data ?? null, isPending, error: error as Error | null, refetch };
}

/** The user's organization and whether they may configure its storage (owner or admin). */
export function useOrganization() {
	const { data, isPending } = useSession();
	const organization = data?.organization ?? null;
	return { organization, canManageStorage: !!organization?.canManageStorage, isPending };
}
