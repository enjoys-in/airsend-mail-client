"use client";

import NextLink from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, type AnchorHTMLAttributes, type MouseEvent, type ReactNode } from "react";
import { FILES_BASE_PATH, withFilesBasePath } from "./base-path";
import { parseFilesSearch, stringifyFilesSearch, type FilesSearch } from "./files-search";
import { parseDashboardSearch, type DashboardSearch } from "./views";

// Navigation inside /v2/files, on Next's App Router. Pages are named by their path below /v2/files; the storage page takes
// its provider and account. Opening a folder, a view, a search or a file only changes the query string: that goes through
// the History API (which Next keeps in step with useSearchParams), so it is instant and asks the server nothing.

export type FilesPath =
	| "/dashboard"
	| "/dashboard/$providerSlug/$accountId"
	| "/dashboard/settings"
	| "/shared"
	| "/configure/storage"
	| "/configure/storage/new"
	| "/configure/storage/new/s3"
	| "/configure/storage/new/telegram"
	| "/configure/storage/new/google";

export type DriveParams = { providerSlug: string; accountId: string };

export type FilesTarget = {
	/** The page; left out (or ".") for the page that is open. */
	to?: FilesPath | ".";
	/** For the storage page. */
	params?: DriveParams;
	/** The whole query string of the new address (it is not merged with the current one). */
	search?: FilesSearch;
};

export type FilesNavigateOptions = FilesTarget & { replace?: boolean };

/** `/dashboard/$providerSlug/$accountId` + params -> `/dashboard/s3/abc` (below /v2/files). */
export function filesPathOf(to: FilesPath, params?: DriveParams): string {
	if (to !== "/dashboard/$providerSlug/$accountId") return to;
	if (!params?.providerSlug || !params.accountId) return "/dashboard";
	return `/dashboard/${encodeURIComponent(params.providerSlug)}/${encodeURIComponent(params.accountId)}`;
}

/** The browser address of a target, e.g. `/v2/files/dashboard/s3/abc?view=recent`. */
export function filesHref({ to, params, search }: FilesTarget, currentPath?: string): string {
	const path = !to || to === "." ? (currentPath ?? FILES_BASE_PATH) : withFilesBasePath(filesPathOf(to, params));
	return `${path}${stringifyFilesSearch(search)}`;
}

/** Only the query string changes: update the address in place (no server round trip, the page stays mounted). */
function sameDocument(href: string): string | null {
	if (typeof window === "undefined") return null;
	const url = new URL(href, window.location.origin);
	return url.pathname === window.location.pathname ? `${url.pathname}${url.search}` : null;
}

function changeQuery(local: string, replace?: boolean) {
	if (local === `${window.location.pathname}${window.location.search}`) return;
	if (replace) window.history.replaceState(null, "", local);
	else window.history.pushState(null, "", local);
}

export function useFilesNavigate() {
	const router = useRouter();
	return useCallback(
		({ replace, ...target }: FilesNavigateOptions) => {
			const href = filesHref(target, typeof window === "undefined" ? undefined : window.location.pathname);
			const local = sameDocument(href);
			if (local !== null) return changeQuery(local, replace);
			if (replace) router.replace(href, { scroll: false });
			else router.push(href, { scroll: false });
		},
		[router]
	);
}

/** The open page's path below /v2/files (`/dashboard/s3/abc`; `/` for /v2/files itself). */
export function useFilesPathname(): string {
	const pathname = usePathname() ?? "";
	const rest = pathname.startsWith(FILES_BASE_PATH) ? pathname.slice(FILES_BASE_PATH.length) : pathname;
	return rest.replace(/\/+$/, "") || "/";
}

const DRIVE_PATH = /^\/dashboard\/[^/]+\/[^/]+$/;

/** Whether `to` is the open page (`fuzzy`: or a page below it). */
export function useIsFilesPath() {
	const path = useFilesPathname();
	return useCallback(
		(to: FilesPath, fuzzy = false) => {
			if (to === "/dashboard/$providerSlug/$accountId") return DRIVE_PATH.test(path);
			return path === to || (fuzzy && path.startsWith(`${to}/`));
		},
		[path]
	);
}

/** The query string as the files app reads it (see files-search.ts). */
export function useFilesSearch(): FilesSearch {
	const params = useSearchParams();
	const query = params?.toString() ?? "";
	return useMemo(() => parseFilesSearch(query), [query]);
}

/** The storage page's query: folder, view, search, open file. */
export function useDashboardSearch(): DashboardSearch {
	const search = useFilesSearch();
	return useMemo(() => parseDashboardSearch(search), [search]);
}

/** The storage in the address (`/dashboard/<providerSlug>/<accountId>`), or nothing on the other pages. */
export function useDriveParams(): Partial<DriveParams> {
	const params = useParams<{ providerSlug?: string | string[]; accountId?: string | string[] }>();
	const one = (value: string | string[] | undefined) => (typeof value === "string" ? safeDecode(value) : undefined);
	const providerSlug = one(params?.providerSlug);
	const accountId = one(params?.accountId);
	return useMemo(() => ({ providerSlug, accountId }), [providerSlug, accountId]);
}

export function safeDecode(value: string): string {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
}

type FilesLinkProps = FilesTarget &
	Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { replace?: boolean; children?: ReactNode };

/** A link to a Files page. One that only changes the query string updates the address in place, like useFilesNavigate. */
export function FilesLink({ to, params, search, replace, onClick, ...props }: FilesLinkProps) {
	const pathname = usePathname() ?? FILES_BASE_PATH;
	const href = filesHref({ to, params, search }, pathname);
	const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
		onClick?.(event);
		if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		const local = sameDocument(href);
		if (local === null) return;
		event.preventDefault();
		changeQuery(local, replace);
	};
	return <NextLink href={href} replace={replace} scroll={false} onClick={handleClick} {...props} />;
}
