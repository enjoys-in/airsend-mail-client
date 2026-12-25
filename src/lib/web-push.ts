// ============================================================================
// Web push for new mail: subscribe this browser with the server's VAPID key, or
// remove its subscription. The server only pushes when the account's
// notifications.push_notification setting is on.
// ============================================================================

import { API } from "@/lib/api/handler";
import { registerAppServiceWorker } from "@/lib/sw-url";
import { subscriptionKeyChanged, urlBase64ToUint8Array } from "@/lib/push-key";

export const pushSupported = () =>
    typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;

/**
 * Subscribes this browser to new-mail pushes with the server's current VAPID key (fetched from the API, so
 * keys can be rotated server-side). An old subscription made with another key is replaced. Only call it
 * once notification permission is granted. True when the server accepted the subscription.
 */
export async function subscribeToPush(): Promise<boolean> {
    if (!pushSupported() || Notification.permission !== "granted") return false;
    const registration = await registerAppServiceWorker();
    const { data } = await API.getWebPushKey();
    const publicKey: string | null = data?.result?.publicKey ?? null;
    if (!publicKey) return false; // web push is not configured on the server
    const serverKey = urlBase64ToUint8Array(publicKey);

    let subscription = await registration.pushManager.getSubscription();
    if (subscription && subscriptionKeyChanged(subscription.options.applicationServerKey, serverKey)) {
        // the server's key was rotated: drop the old subscription here and on the server, then subscribe again
        await API.unsubscribeWebPush(subscription.endpoint).catch(() => undefined);
        await subscription.unsubscribe().catch(() => false);
        subscription = null;
    }
    subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: serverKey });
    const { data: saved } = await API.subcribeWebPush(subscription.toJSON());
    return Boolean(saved?.success && saved?.result?.enabled !== false);
}

/** Asks for notification permission (call from a click), then subscribes. True when push is on. */
export async function enablePush(): Promise<boolean> {
    if (!pushSupported()) return false;
    const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (permission !== "granted") return false;
    return subscribeToPush();
}

/** Removes this browser's subscription, on the server and in the browser. */
export async function disablePush(): Promise<void> {
    if (!pushSupported()) return;
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    await API.unsubscribeWebPush(subscription.endpoint).catch(() => undefined);
    await subscription.unsubscribe().catch(() => false);
}

const RECHECK_MS = 6 * 60 * 60 * 1000;
let lastCheck = 0;
let watching = false;

/**
 * Keeps the subscription on the server's current key while the app stays open: checks again when the tab comes back
 * into view (at most every 6 hours) and right away when the service worker reports a pushsubscriptionchange.
 * `enabled` is read on every check (push may be turned off meanwhile). Call once; returns a function that stops it.
 */
export function watchPushKey(enabled: () => boolean): () => void {
    if (!pushSupported() || watching) return () => undefined;
    watching = true;
    lastCheck = Date.now();
    const refresh = (force: boolean) => {
        if (!enabled() || Notification.permission !== "granted") return;
        if (!force && Date.now() - lastCheck < RECHECK_MS) return;
        lastCheck = Date.now();
        subscribeToPush().catch((err) => console.error("Push subscription refresh failed", err));
    };
    const onVisible = () => { if (document.visibilityState === "visible") refresh(false); };
    const onMessage = (event: MessageEvent) => { if (event.data?.type === "push-subscription-change") refresh(true); };
    document.addEventListener("visibilitychange", onVisible);
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => {
        watching = false;
        document.removeEventListener("visibilitychange", onVisible);
        navigator.serviceWorker.removeEventListener("message", onMessage);
    };
}
