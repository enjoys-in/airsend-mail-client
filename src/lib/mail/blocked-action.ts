// What mail from a blocked sender gets, per mailbox (account_settings.email_settings.blocked_action):
// "spam" (the default) files it to spam quietly, "bounce" rejects it with a delivery failure notice.

import { airsendDB } from "@/db";
import { API } from "@/lib/api/handler";
import { withSyncGuard } from "@/lib/api/sync-guard";
import type { BlockedAction } from "@/lib/types/get-user-settings-response";
import { useSettingsStore } from "@/store/settings";

export type { BlockedAction };

/** The mailbox's setting as loaded with the settings; "spam" when it was never set. */
export function useBlockedAction(): BlockedAction {
  return useSettingsStore((s) => s.settings?.email_settings?.blocked_action) === "bounce" ? "bounce" : "spam";
}

/** What the user is told happens to a blocked sender's mail. */
export function blockedActionText(action: BlockedAction): string {
  return action === "bounce"
    ? "Mail from this sender will be rejected and they'll get a delivery failure notice."
    : "Mail from this sender will go straight to Spam. They won't be told.";
}

/** Saves the setting on the server (merged into email_settings), then in IndexedDB and the settings store. */
export async function saveBlockedAction(email: string, action: BlockedAction): Promise<void> {
  const { data } = await API.handleUpdateMailUserSetting({ email, settings: { email_settings: { blocked_action: action } } });
  if (!data?.success) throw new Error(data?.message || "Could not save the setting");
  const current = useSettingsStore.getState().settings?.email_settings;
  const next = { ...(current ?? {}), blocked_action: action } as NonNullable<typeof current>;
  useSettingsStore.getState().setSettings({ email_settings: next });
  // Already on the server: written without the settings sync sending it again
  await withSyncGuard(() => airsendDB.updateNestedItem("settings", email, "settings.email_settings" as never, next as never)).catch(
    () => undefined,
  );
}
