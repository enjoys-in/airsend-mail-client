import Cookies from "js-cookie";

export const ACTIVE_MAILBOX_COOKIE = "airsend_active_mailbox";

let cachedMailbox: string | null = null;

export function getActiveMailbox(): string | null {
    if (cachedMailbox) return cachedMailbox;
    if (typeof window === "undefined") return null;
    const fromCookie = Cookies.get(ACTIVE_MAILBOX_COOKIE) || null;
    cachedMailbox = fromCookie;
    return fromCookie;
}

export function setActiveMailbox(email: string | null) {
    cachedMailbox = email ? email.trim().toLowerCase() : null;
    if (typeof window === "undefined") return;
    if (cachedMailbox) {
        Cookies.set(ACTIVE_MAILBOX_COOKIE, cachedMailbox, { path: "/", sameSite: "lax" });
    } else {
        Cookies.remove(ACTIVE_MAILBOX_COOKIE, { path: "/" });
    }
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
