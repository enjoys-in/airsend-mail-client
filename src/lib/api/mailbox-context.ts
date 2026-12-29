import Cookies from "js-cookie";

// The mailbox this tab works in: a shared mailbox (its owner's address), or null for the account's own. Requests
// name it in X-Mailbox-Email (api.instance). Kept per tab, in sessionStorage (a reload keeps the tab's choice):
// it was a cookie, which every tab shares, so a tab showing its own inbox could fetch the shared mailbox another
// tab had open, and file that mailbox's list and counts under its own.
const STORAGE_KEY = "airsend:active-mailbox";
/** The old cross-tab cookie, removed when found. */
const LEGACY_COOKIE = "airsend_active_mailbox";

/** undefined: not read from sessionStorage yet. */
let cachedMailbox: string | null | undefined;

export function getActiveMailbox(): string | null {
    if (cachedMailbox !== undefined) return cachedMailbox;
    if (typeof window === "undefined") return null;
    try {
        cachedMailbox = sessionStorage.getItem(STORAGE_KEY) || null;
    } catch {
        cachedMailbox = null;
    }
    if (Cookies.get(LEGACY_COOKIE)) Cookies.remove(LEGACY_COOKIE, { path: "/" });
    return cachedMailbox;
}

export function setActiveMailbox(email: string | null) {
    cachedMailbox = email ? email.trim().toLowerCase() : null;
    if (typeof window === "undefined") return;
    try {
        if (cachedMailbox) sessionStorage.setItem(STORAGE_KEY, cachedMailbox);
        else sessionStorage.removeItem(STORAGE_KEY);
    } catch { }
}

export function shouldAttachMailboxHeader(url?: string): boolean {
    if (!url) return false;
    const blocked = [
        "/admin",
        "/profile",
        "/get-user-settings",
        "/update-user-settings",
        "/shared-mailboxes",
        "/mailbox-shares",
        "/auth/",
    ];
    return !blocked.some((p) => url.includes(p));
}
