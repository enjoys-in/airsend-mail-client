import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { toast } from "sonner";
import { serviceFetch } from "@/app/v2/(version-2)/(home)/files/_lib/service-unavailable";
import { withFilesBasePath } from "@/app/v2/(version-2)/(home)/files/_lib/base-path";
import { SESSION_QUERY_KEY } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import env from "@/app/v2/(version-2)/(home)/files/_packages/env/client";
import { usePersistedQuery } from "@/app/v2/(version-2)/(home)/files/_lib/files-list-cache";
import type { DriveProvider } from "@/app/v2/(version-2)/(home)/files/_packages/shared";

// Google Drive storage (files server): which providers this server offers, the OAuth connect / reconnect, and the
// return from Google. The server is the judge: without GET /api/providers (an older server) Google Drive is treated as
// unavailable and nothing about it is shown.

type ProviderAvailability = { id: DriveProvider; available: boolean };

/** GET /api/providers. `null` when the server doesn't have the endpoint (404) or the answer can't be read. */
export function useStorageProviders() {
	// Which kinds the server offers changes rarely: the stored answer shows at once (files:providers).
	usePersistedQuery(["storageProviders"], { ns: "files:providers" });
	return useQuery({
		queryKey: ["storageProviders"],
		queryFn: async (): Promise<ProviderAvailability[] | null> => {
			const response = await serviceFetch(`${env.VITE_BACKEND_URL}/api/providers`, { credentials: "include" });
			if (!response.ok) return null;
			const body = (await response.json().catch(() => null)) as { providers?: ProviderAvailability[] } | null;
			return Array.isArray(body?.providers) ? body.providers : null;
		},
		staleTime: 5 * 60 * 1000,
		retry: false,
	});
}

export function useGoogleDriveAvailable(): boolean {
	const { data } = useStorageProviders();
	return !!data?.find(p => p.id === "google")?.available;
}

/** The 401 a storage call answers when a Google Drive grant was revoked: reconnect, don't sign out. */
export function isReconnectRequired(error: unknown): boolean {
	return error instanceof Error && error.message.includes("reconnect_required");
}

/**
 * Starts the Google OAuth flow: asks the server for Google's consent URL and goes there. Google comes back to `returnTo`
 * (a Files page, so useGoogleConnectReturn can finish). `accountId` (the account ROW id) reconnects that storage.
 */
export function useConnectGoogle() {
	return useMutation({
		mutationFn: async ({ returnPath, nickname, accountId }: { returnPath: string; nickname?: string; accountId?: string }) => {
			const params = new URLSearchParams({ returnTo: `${window.location.origin}${withFilesBasePath(returnPath)}` });
			if (nickname?.trim()) params.set("nickname", nickname.trim());
			if (accountId) params.set("accountId", accountId);
			const response = await serviceFetch(`${env.VITE_BACKEND_URL}/api/account/google/authorize?${params}`, {
				credentials: "include",
			});
			const body = (await response.json().catch(() => null)) as { url?: string; message?: string; code?: string } | null;
			if (!response.ok || !body?.url) {
				if (body?.code === "google_unavailable") throw new Error("Google Drive isn't set up on this files server.");
				throw new Error(body?.message || "Couldn't start connecting Google Drive.");
			}
			window.location.assign(body.url);
		},
		onError: error => toast.error(error.message),
	});
}

type ReturnSearch = {
	provider?: string;
	status?: string;
	accountId?: string;
	id?: string;
	error?: string;
	message?: string;
};

/**
 * On the page Google returns to: `?provider=google&status=connected&accountId=…` refreshes the storage list and opens the
 * new storage's files; `status=error` shows the server's message. Either way the query is removed from the address.
 * `onError` also gets the message, to show it on the page.
 */
export function useGoogleConnectReturn(onError?: (message: string) => void) {
	const search = useSearch({ strict: false }) as ReturnSearch;
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const handled = useRef(false);

	useEffect(() => {
		if (handled.current || search.provider !== "google" || !search.status) return;
		handled.current = true;
		const clear = () => void navigate({ to: ".", search: {}, replace: true });

		if (search.status === "connected") {
			toast.success("Google Drive connected");
			void Promise.all([
				queryClient.invalidateQueries({ queryKey: ["accounts"] }),
				queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY }),
			]).then(() => {
				if (search.accountId) {
					navigate({ to: "/dashboard/$providerSlug/$accountId", params: { providerSlug: "gdrive", accountId: search.accountId } });
				} else {
					clear();
				}
			});
			return;
		}

		const message = search.message || "Google Drive could not be connected.";
		toast.error(message);
		onError?.(message);
		clear();
	}, [search, navigate, queryClient, onError]);
}
