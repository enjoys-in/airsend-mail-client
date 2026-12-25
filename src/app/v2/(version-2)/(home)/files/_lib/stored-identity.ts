import { cacheKey, configureNamespace, getCached, removeCached, updateCached } from "@/lib/cache";
import { getLastAccount } from "@/lib/api/last-account";
import { dropCachedBlobScope } from "@/lib/blob-cache";
import type { OrganizationRole, Session } from "./session";
import { FILES_NAMESPACES, filesBlobScopePrefix, filesCachePrefix, type FilesScope } from "./files-cache-keys";

// Who Files is open for, kept on this device so Files can open from its stored lists before the files backend answers
// `get-session` (as Mail starts from its stored profile). Only what the screens show and the cache keys need: the address,
// name and user id, the organization (id, name, role, may manage storage) and the storage last opened. Never the session
// id, its expiry, tokens, cookies, keys, links or passwords. It lives in the shared API cache under the AirSend account
// last signed in here (lib/api/last-account): signing out clears that pointer, so the next person never starts from it,
// and "clear data on this device" (and a revoked or banned account) deletes the whole cache. The live answer always
// confirms or replaces it.

export const IDENTITY_NAMESPACE = "files:identity";
configureNamespace(IDENTITY_NAMESPACE, { maxEntries: 20, maxBytes: 64 * 1024 });

export type StorageRef = { providerId: string; accountId: string };

export type StoredIdentity = {
	email: string;
	userId: string;
	name: string;
	orgId: string;
	orgName: string;
	role: OrganizationRole;
	canManageStorage: boolean;
	/** The storage last opened, so /v2/files goes straight to it. */
	storage: StorageRef | null;
};

const ROLES: readonly OrganizationRole[] = ["owner", "admin", "member"];

const identityKey = (email: string) => cacheKey(email, IDENTITY_NAMESPACE);

const str = (v: unknown) => (typeof v === "string" ? v : "");

function storageOf(value: unknown): StorageRef | null {
	if (!value || typeof value !== "object") return null;
	const { providerId, accountId } = value as Partial<StorageRef>;
	return typeof providerId === "string" && providerId && typeof accountId === "string" && accountId
		? { providerId, accountId }
		: null;
}

/** The identity to keep from a live session: whitelisted fields only. Null without an organization. */
export function identityFromSession(session: Session, storage: StorageRef | null = null): StoredIdentity | null {
	const email = session.user?.email?.trim();
	const org = session.organization;
	if (!email || !org?.id) return null;
	return {
		email: email.toLowerCase(),
		userId: str(session.user.id),
		name: str(session.user.name),
		orgId: org.id,
		orgName: str(org.name),
		role: ROLES.includes(org.role) ? org.role : "member",
		canManageStorage: !!org.canManageStorage,
		storage: storageOf(storage),
	};
}

/** A stored value back into an identity (null when it is not one, or belongs to another address). */
export function parseIdentity(value: unknown, email: string): StoredIdentity | null {
	if (!value || typeof value !== "object") return null;
	const v = value as Record<string, unknown>;
	if (str(v.email).toLowerCase() !== email.trim().toLowerCase() || !str(v.orgId)) return null;
	const role = v.role as OrganizationRole;
	return {
		email: str(v.email).toLowerCase(),
		userId: str(v.userId),
		name: str(v.name),
		orgId: str(v.orgId),
		orgName: str(v.orgName),
		role: ROLES.includes(role) ? role : "member",
		canManageStorage: v.canManageStorage === true,
		storage: storageOf(v.storage),
	};
}

/** A session shaped from the stored identity, for screens to show until the live answer. No session id or expiry. */
export function sessionFromIdentity(identity: StoredIdentity): Session {
	return {
		user: { id: identity.userId, email: identity.email, name: identity.name },
		session: { id: "", userId: identity.userId },
		organization: {
			id: identity.orgId,
			name: identity.orgName,
			role: identity.role,
			canManageStorage: identity.canManageStorage,
		},
	};
}

/** The identity stored for the AirSend account last signed in here, or null (none, signed out, unreadable). */
export async function readStoredIdentity(email: string | null = getLastAccount()): Promise<StoredIdentity | null> {
	if (!email) return null;
	try {
		return parseIdentity(await getCached(identityKey(email)), email);
	} catch {
		return null;
	}
}

/** Stores the identity; without a storage pointer of its own it keeps the stored one of the same organization. */
export function storeIdentity(identity: StoredIdentity): Promise<void> {
	return updateCached<StoredIdentity>(identityKey(identity.email), current => {
		const previous = parseIdentity(current, identity.email);
		const storage = identity.storage ?? (previous?.orgId === identity.orgId ? previous.storage : null);
		return { ...identity, storage };
	}).catch(() => undefined);
}

export function forgetIdentity(email: string): Promise<void> {
	if (!email.trim()) return Promise.resolve();
	return removeCached(identityKey(email)).catch(() => undefined);
}

/**
 * Everything Files keeps for one account in one organization: the stored lists (every files kind), the local copies of
 * opened files and the identity. For when the organization takes Files away (403, no organization any more).
 */
export async function dropFilesScopeData(scope: FilesScope): Promise<void> {
	await Promise.allSettled([
		...FILES_NAMESPACES.map(ns => removeCached(filesCachePrefix(scope, ns, []))),
		dropCachedBlobScope(filesBlobScopePrefix(scope)),
		forgetIdentity(scope.email),
	]);
}
