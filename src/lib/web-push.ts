// ============================================================================
// Web push for new mail: subscribe this browser with the server's VAPID key, or
// remove its subscription. The server only pushes when the account's
// notifications.push_notification setting is on.
// ============================================================================

import { API } from "@/lib/api/handler";
import { registerAppServiceWorker } from "@/lib/sw-url";

function urlBase64ToUint8Array(base64String: string) {
    const padding = "=".repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = atob(base64);
    return new Uint8Array([...rawData].map((char) => char.charCodeAt(0)));
}

const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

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
    const currentKey = subscription?.options.applicationServerKey;
    if (subscription && !(currentKey && sameBytes(new Uint8Array(currentKey), serverKey))) {
        await subscription.unsubscribe();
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
