import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFilesNavigate, useFilesSearch } from "@/app/v2/(version-2)/(home)/files/_lib/files-nav";
import { toast } from "sonner";
import { serviceFetch } from "@/app/v2/(version-2)/(home)/files/_lib/service-unavailable";
import { withFilesBasePath } from "@/app/v2/(version-2)/(home)/files/_lib/base-path";
import { SESSION_QUERY_KEY } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import env from "@/app/v2/(version-2)/(home)/files/_packages/env/client";
import { usePersistedQuery } from "@/app/v2/(version-2)/(home)/files/_lib/files-list-cache";
import type { DriveProvider } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { StorageApiError } from "@/app/v2/(version-2)/(home)/files/_hooks/useStorageEdit";

// Google Drive storage (files server): which providers this server offers, the OAuth connect / reconnect, and the
// return from Google. The server is the judge: without GET /api/providers (an older server) Google Drive is treated as
// unavailable and nothing about it is shown.
//
// Bring your own key: each organization connects with its own Google Cloud OAuth client. The client secret is only ever
// sent in a POST body; it is never put in a URL, cached or stored here.

type ProviderAvailability = {
	id: DriveProvider;
	available: boolean;
	/** Google: what the organization registers on its OAuth client. */
	redirectUri?: string;
	javascriptOrigin?: string | null;
	/** Telegram: the limits of an account without its own Telegram app (Bot API only), in bytes. */
	botApi?: { uploadBytes: number; downloadBytes: number };
};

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

/**
 * The URIs the organization's OAuth client needs: the redirect URI from the server, and the JavaScript origin (this
 * app's address; the server's answer when it gives one).
 */
export function useGoogleClientSetup(): { redirectUri: string; javascriptOrigin: string } {
	const { data } = useStorageProviders();
	const google = data?.find(p => p.id === "google");
	return {
		redirectUri: google?.redirectUri || `${env.VITE_BACKEND_URL.replace(/\/+$/, "")}/api/account/google/callback`,
		javascriptOrigin: google?.javascriptOrigin || (typeof window === "undefined" ? "" : window.location.origin),
	};
}

/** The 401 a storage call answers when a Google Drive needs an owner or admin: reconnect, don't sign out. */
export function isReconnectRequired(error: unknown): boolean {
	return error instanceof Error && (error.message.includes("reconnect_required") || isGoogleClientInvalid(error));
}

/** Google refused the organization's OAuth client (deleted, or its secret reset). */
export function isGoogleClientInvalid(error: unknown): boolean {
	return error instanceof Error && error.message.includes("google_client_invalid");
}

/** Shown for an account whose `reconnectCode` is google_client_invalid. */
export const GOOGLE_CLIENT_INVALID_TEXT = "Google client invalid: update the client secret or reconnect";

export type ConnectGoogleInput = {
	returnPath: string;
	nickname?: string;
	/** Reconnect this storage (its ROW id), with its stored client unless clientId/clientSecret are given. */
	accountId?: string;
	clientId?: string;
	clientSecret?: string;
};

/**
 * Starts the Google OAuth flow: POSTs the organization's client (or the storage to reconnect) to the server, which
 * answers Google's consent URL, and goes there. Google comes back to `returnTo` (a Files page, so useGoogleConnectReturn
 * can finish). Errors about one field (clientId, clientSecret) go to `onFieldError` when given; others are toasts.
 */
export function useConnectGoogle(options: { onFieldError?: (error: StorageApiError) => void } = {}) {
	return useMutation({
		mutationFn: async ({ returnPath, nickname, accountId, clientId, clientSecret }: ConnectGoogleInput) => {
			const body: Record<string, string> = { returnTo: `${window.location.origin}${withFilesBasePath(returnPath)}` };
			if (nickname?.trim()) body.nickname = nickname.trim();
			if (accountId) body.accountId = accountId;
			if (clientId?.trim()) body.clientId = clientId.trim();
			if (clientSecret?.trim()) body.clientSecret = clientSecret.trim();
			const response = await serviceFetch(`${env.VITE_BACKEND_URL}/api/account/google/authorize`, {
				method: "POST",
				credentials: "include",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(body),
			});
			const answer = (await response.json().catch(() => null)) as
				| { url?: string; message?: string; code?: string; field?: string }
				| null;
			if (!response.ok || !answer?.url) {
				if (answer?.code === "client_required" && accountId && !clientId) {
					throw new StorageApiError(
						"This Google Drive has no OAuth client of your organization yet. Open Edit storage › Change client and enter its Client ID and secret.",
						response.status,
						answer.code
					);
				}
				throw new StorageApiError(
					answer?.message || "Couldn't start connecting Google Drive.",
					response.status,
					answer?.code,
					answer?.field
				);
			}
			window.location.assign(answer.url);
		},
		onError: error => {
			if (error instanceof StorageApiError && error.field && options.onFieldError) options.onFieldError(error);
			else toast.error(error.message);
		},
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
	const search = useFilesSearch() as ReturnSearch;
	const navigate = useFilesNavigate();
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
