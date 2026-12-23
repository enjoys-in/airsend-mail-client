// ============================================================================
// The user access token (JWT) and a signal for when it changes in-session.
// The server sets/rotates the access_token cookie (or another tab signs in);
// the page is not told, so the token is re-read after API responses, when the
// tab regains focus, and on cookie/storage change events where supported.
// The server's access_token cookie is httpOnly, so in a browser its value is
// unreadable: there an API response the server accepted is the signal.
// ============================================================================

import Cookies from "js-cookie";

/** The user JWT the REST API and the /mail socket send: the access_token cookie, else localStorage. */
export function readAccessToken(): string {
    if (typeof window === "undefined") return "";
    return Cookies.get("access_token") || localStorage.getItem("access_token") || "";
}

/** "changed": the readable token is a new one. "confirmed": the token is unreadable (httpOnly cookie) and the API just accepted a request. */
export type AccessTokenSignal = "changed" | "confirmed";
type Listener = (signal: AccessTokenSignal) => void;

const listeners = new Set<Listener>();
let lastToken = "";
let detachWatchers: (() => void) | null = null;

function emit(signal: AccessTokenSignal): void {
    for (const fn of listeners) fn(signal);
}

/**
 * Notify listeners if the stored token differs from the last one seen (one cookie read; no-op
 * without listeners). `serverAccepted`: the API just answered a request, which is the only sign of
 * a valid session when the token lives in an httpOnly cookie.
 */
export function checkAccessToken(serverAccepted = false): void {
    if (listeners.size === 0) return;
    const token = readAccessToken();
    if (token !== lastToken) {
        lastToken = token;
        // A cleared token is a logout, handled elsewhere: only a new token is signalled
        if (token) emit("changed");
        return;
    }
    if (serverAccepted && !token) emit("confirmed");
}

function attachWatchers(): () => void {
    const check = () => checkAccessToken(false);
    const onVisibility = () => {
        if (document.visibilityState === "visible") check();
    };
    const onStorage = (event: StorageEvent) => {
        if (event.key === "access_token") check();
    };
    // Cookie Store API (Chromium): reports cookie writes from any tab or response
    const cookieStore = (window as Window & { cookieStore?: EventTarget }).cookieStore;

    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("storage", onStorage);
    cookieStore?.addEventListener?.("change", check);

    return () => {
        window.removeEventListener("focus", check);
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("storage", onStorage);
        cookieStore?.removeEventListener?.("change", check);
    };
}

/** Call `fn` whenever the user access token changes (see AccessTokenSignal). Returns the unsubscribe function. */
export function onAccessTokenChange(fn: Listener): () => void {
    if (typeof window === "undefined") return () => undefined;
    if (listeners.size === 0) {
        lastToken = readAccessToken();
        detachWatchers = attachWatchers();
    }
    listeners.add(fn);
    return () => {
        listeners.delete(fn);
        if (listeners.size === 0) {
            detachWatchers?.();
            detachWatchers = null;
        }
    };
}
