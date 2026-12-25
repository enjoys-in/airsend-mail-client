// The server's web push (VAPID) public key versus the key a browser subscription was made with.

export function urlBase64ToUint8Array(base64String: string) {
    const padding = "=".repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = atob(base64);
    return new Uint8Array([...rawData].map((char) => char.charCodeAt(0)));
}

const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * True when this browser's subscription was made with another key than the server's current one, i.e. the server's
 * VAPID keys were rotated: the push service refuses pushes signed with the new key for it, so it must be replaced.
 */
export function subscriptionKeyChanged(subscriptionKey: ArrayBuffer | null | undefined, serverKey: Uint8Array): boolean {
    return !(subscriptionKey && sameBytes(new Uint8Array(subscriptionKey), serverKey));
}
