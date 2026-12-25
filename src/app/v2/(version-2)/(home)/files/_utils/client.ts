import type { ClientRequestOptions } from "hono/client";
import type { AppType } from "@/app/v2/(version-2)/(home)/files/_packages/server";
import env from "@/app/v2/(version-2)/(home)/files/_packages/env/client";
import { hc } from "hono/client";
import { serviceFetch } from "@/app/v2/(version-2)/(home)/files/_lib/service-unavailable";

const createClient = (options?: ClientRequestOptions) => {
	if (!env.VITE_BACKEND_URL) {
		throw new Error("VITE_BACKEND_URL is not configured");
	}
	// Typed as `any`: the backend `AppType` lives in its own repo (see _packages/server).
	return hc<AppType>(env.VITE_BACKEND_URL, { fetch: serviceFetch, ...options }) as any;
};
export const publicClient = createClient();

export const createProtectedClient = (options?: ClientRequestOptions) =>
	createClient({
		...options,
		init: {
			...options?.init,
			credentials: "include",
		},
	});

export const protectedClient = createProtectedClient();

// Loosely typed like the clients above: ReturnType<typeof hc<AppType>> is a client with no routes.
export type DriveProviderClient = AppType;

let authContext: { openSignIn: () => void } | null = null;

// This function allows us to access the auth context outside of React components
export const setAuthContext = (context: { openSignIn: () => void }) => {
	authContext = context;
};

export async function handleUnauthorizedError<T extends () => Promise<Response>>(
	requestFn: T,
	errorMessage: string
): Promise<Awaited<ReturnType<T>>> {
	const response = await requestFn();

	if (!response.ok) {
		const errorDetails = await response.text().catch(() => response.statusText);
		// A revoked Google Drive grant (401 `reconnect_required`) or a refused OAuth client (401 `google_client_invalid`): the
		// storage needs an owner or admin, the user stays signed in.
		if (
			response.status === 401 &&
			!errorDetails.includes("reconnect_required") &&
			!errorDetails.includes("google_client_invalid")
		) {
			// Check if this is a provider switching related error
			if (errorDetails.includes("re-authenticate") || errorDetails.includes("Authentication expired")) {
				authContext?.openSignIn();
			}
		}
		throw new Error(`${errorMessage}. Status: ${response.status}. ${errorDetails}`);
	}

	return response as Awaited<ReturnType<T>>;
}
