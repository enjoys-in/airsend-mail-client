"use client";

import { memo, useCallback, useState } from "react";
import { BookUser } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { db } from "@/db";
import { useContactsConfig } from "@/hooks/use-contacts-sync";
import { useSettingsPersist } from "@/hooks/use-settings-persist";
import { ContactsError } from "@/lib/contacts/api";
import type { ContactsConfig } from "@/lib/contacts/cards";
import { parseSyncState, syncContacts, syncKey } from "@/lib/contacts/sync";
import type { ICalenderConfig } from "@/lib/types/get-user-settings-response";
import { SettingsPageHeader } from "./shared";
import AddressBooks from "./contacts/address-books";
import ContactList from "./contacts/contact-list";
import ContactsGeneral from "./contacts/contacts-general";

/** What the calendar settings hold for an account that never opened them. */
const NO_CALENDAR: ICalenderConfig = {
  enable_calender: false,
  calender_sync_interval: 15,
  notifications: true,
  sharing: false,
  config: [],
};

function ContactsSettings({ email }: { email: string }) {
  const account = email.toLowerCase();
  const { settings, save, isSaving } = useSettingsPersist(email);
  const config = useContactsConfig();
  const [syncing, setSyncing] = useState(false);

  // This device's copy, which every sync writes: the page follows it
  const books = useLiveQuery(() => db.address_books.where("account").equals(account).toArray(), [account]);
  const cards = useLiveQuery(() => db.address_cards.where("account").equals(account).toArray(), [account]);
  const status = useLiveQuery(async () => parseSyncState((await db.sync_meta.get(syncKey(account)))?.value), [account]);

  /** Sync now; false, with the reason shown, when it failed. */
  const sync = useCallback(
    async (using: ContactsConfig = config) => {
      setSyncing(true);
      try {
        await syncContacts(email, using, true);
        return true;
      } catch (error) {
        toast.error(error instanceof ContactsError ? error.message : "Your contacts couldn't be synced.");
        return false;
      } finally {
        setSyncing(false);
      }
    },
    [config, email],
  );

  // Kept with the calendar's settings: the same server has both
  const change = useCallback(
    async (patch: Partial<ContactsConfig>) => {
      const next = { ...config, ...patch };
      await save("calender_config", { ...(settings?.calender_config ?? NO_CALENDAR), contacts: next });
      if (patch.enabled || patch.collect) await sync(next);
    },
    [config, save, settings?.calender_config, sync],
  );

  return (
    <div className="w-full space-y-8 animate-in fade-in duration-150">
      <SettingsPageHeader
        title="Contacts"
        description="Your address books, kept in step with your phone and other mail apps, and offered when you write in To, Cc and Bcc."
        icon={<BookUser className="size-5" />}
        badge={<Badge variant="outline" className="text-xs font-normal">Address book</Badge>}
      />

      <div className="space-y-6">
        <ContactsGeneral
          config={config}
          status={status}
          disabled={isSaving || !settings}
          syncing={syncing}
          onChange={change}
          onSync={() => sync()}
        />
        <AddressBooks books={books ?? []} cards={cards ?? []} onChanged={() => sync()} />
        <ContactList account={account} books={books ?? []} cards={cards} onChanged={() => sync()} />
      </div>
    </div>
  );
}

export default memo(ContactsSettings);
