/**
 * Senders whose remote images always load ("Allow images from this sender" under a mail with hidden images), kept
 * with the account (email_privacy.trusted_image_senders), so every browser and the desktop app can follow it.
 * Addresses, lower case. No React here (trusted-images.test.ts).
 */

export const MAX_TRUSTED_IMAGE_SENDERS = 500;

const ADDRESS = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const normal = (value: unknown) => (typeof value === "string" ? value.trim().toLowerCase() : "");

/** The stored list, cleaned: addresses only, lower case, once each. */
export function readTrustedImageSenders(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const entry of value) {
    const address = normal(entry);
    if (ADDRESS.test(address)) seen.add(address);
  }
  return [...seen];
}

export function isTrustedImageSender(list: readonly string[], address: string | null | undefined): boolean {
  const a = normal(address);
  return a !== "" && list.includes(a);
}

/** The list with `address` added (newest last; the oldest dropped past the limit). Unchanged for a non-address. */
export function withTrustedImageSender(list: readonly string[], address: string): string[] {
  const a = normal(address);
  if (!ADDRESS.test(a)) return [...list];
  const next = [...list.filter((x) => x !== a), a];
  return next.slice(-MAX_TRUSTED_IMAGE_SENDERS);
}

export function withoutTrustedImageSender(list: readonly string[], address: string): string[] {
  const a = normal(address);
  return list.filter((x) => x !== a);
}
