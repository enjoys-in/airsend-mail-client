import Cookies from "js-cookie"
import { isAirsendHost } from "./own-hosts"

/**
 * The sign-in on an organization's custom webmail address (webmail.acme.com).
 *
 * The API sets its `access_token` cookie (httpOnly) for airsend.in, so on a custom host the browser never has it: the
 * web app's server (proxy.ts) would see no session, and calls to the API are cross-site, where a SameSite=Lax cookie
 * isn't sent either. So after a sign-in there, the returned token is kept as this host's own `access_token` cookie
 * (readable by the page: the API client and the /mail socket send it as the Bearer token, proxy.ts reads it). Path /,
 * no domain, so every existing sign-out / expiry path that clears `access_token` on this host clears it too.
 * On AirSend's own hosts none of this runs: the API's cookie keeps working as before.
 */

/** The API's cookie lifetime (AuthController cookieOptions: 90 days). An expired JWT is refused earlier anyway. */
const LIFETIME_DAYS = 90

/** This page is open on a host that isn't one of AirSend's own (lib/branding/own-hosts.ts). False on the server. */
export function isCustomWebmailHost(): boolean {
    return typeof window !== "undefined" && !isAirsendHost(window.location.host)
}

/** After a successful sign-in on a custom host: keep the token as this host's session cookie. No-op elsewhere. */
export function storeHostSession(token: unknown): void {
    if (typeof token !== "string" || !token || !isCustomWebmailHost()) return
    Cookies.set("access_token", token, {
        expires: LIFETIME_DAYS,
        path: "/",
        sameSite: "lax",
        // Custom hosts are served over HTTPS (Caddy); plain http only in a local test, where a Secure cookie wouldn't stick
        secure: window.location.protocol === "https:",
    })
}

/** Sign-out on a custom host: drop this host's session cookie. No-op elsewhere. */
export function clearHostSession(): void {
    if (!isCustomWebmailHost()) return
    Cookies.remove("access_token", { path: "/" })
}
