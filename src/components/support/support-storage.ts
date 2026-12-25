import { SUPPORT_CHAT_STORAGE_PREFIX } from "@/db/wipe-pending";

// Where the support chat keeps an account's conversations (the plugin's `conversations.persist` key). "Sign out and
// clear data on this device" deletes every key with this prefix (db/wipe-pending.ts). Only the chat's own messages:
// never tokens.

export const supportConversationsKey = (email: string) =>
  `${SUPPORT_CHAT_STORAGE_PREFIX}conversations:${email || "guest"}`;

/** Before 3.x the history was a single thread kept by persistencePlugin under this key; conversations replace it. */
export const legacyHistoryKey = (email: string) => `${SUPPORT_CHAT_STORAGE_PREFIX}${email || "guest"}`;

export interface StoredConversation {
  id: string;
  title?: string;
  preview?: string;
  updatedAt: number;
  unreadCount?: number;
}

/** The newest conversations of an account, read from what the plugin stored (newest first). */
export function recentConversations(email: string, limit: number): StoredConversation[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(supportConversationsKey(email)) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((c): c is StoredConversation => !!c && typeof c.id === "string" && typeof c.updatedAt === "number")
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, limit);
  } catch {
    return [];
  }
}
