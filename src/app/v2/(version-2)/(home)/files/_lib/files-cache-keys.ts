import { cacheKey, keyPrefix } from "@/lib/cache/cache-key";

// Keys of the files app's entries in the shared API cache: `<email>::files:<kind>::<org>/<part>/<part>/`. Every part is
// URI-encoded and followed by "/", so an id can't run into the next part, and a storage account's entries share the prefix
// `<email>::files:<kind>::<org>/<provider>/<account>/` (used to forget them when the account is removed).

export type FilesCacheNamespace =
	| "files:list"
	| "files:breadcrumbs"
	| "files:drive-info"
	| "files:pinned"
	| "files:tags"
	| "files:accounts"
	| "files:shared-with-me"
	| "files:providers"
	| "files:tg-chats"
	| "files:trash"
	| "files:recent"
	| "files:opened"
	| "files:gallery"
	| "files:shared-by-me"
	| "files:starred";

/** Kinds whose parts start with the provider and storage account. */
export const FILES_ACCOUNT_NAMESPACES: readonly FilesCacheNamespace[] = [
	"files:list",
	"files:breadcrumbs",
	"files:drive-info",
	"files:pinned",
	"files:tags",
	"files:trash",
	"files:recent",
	"files:opened",
	"files:gallery",
	"files:shared-by-me",
	"files:starred",
];

/** Every kind of the files cache: what goes when an organization takes Files away from the account. */
export const FILES_NAMESPACES: readonly FilesCacheNamespace[] = [
	...FILES_ACCOUNT_NAMESPACES,
	"files:accounts",
	"files:shared-with-me",
	"files:providers",
	"files:tg-chats",
];

export interface FilesScope {
	email: string;
	orgId: string;
}

const encode = (parts: readonly (string | null | undefined)[]) => parts.map(p => `${encodeURIComponent(p ?? "")}/`).join("");

export function filesCacheKey(scope: FilesScope, ns: FilesCacheNamespace, parts: readonly (string | null | undefined)[]): string {
	return cacheKey(scope.email, ns, encode([scope.orgId, ...parts]));
}

/** Prefix of every key whose parts start with `parts` (whole parts only: `acc1` never matches `acc10`). */
export function filesCachePrefix(scope: FilesScope, ns: FilesCacheNamespace, parts: readonly string[]): string {
	return `${keyPrefix(scope.email, ns)}${encode([scope.orgId, ...parts])}`;
}

/** Start of the local-copy (lib/blob-cache) scopes of one account in one organization: `files:<email>:<org>:`. */
export function filesBlobScopePrefix(scope: FilesScope): string {
	return `files:${scope.email.trim().toLowerCase()}:${scope.orgId}:`;
}
