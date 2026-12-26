"use client";

import { memo } from "react";
import { formatDistanceToNow } from "date-fns";
import { AlertCircle, Loader2, RefreshCw, Smartphone, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CONTACT_SYNC_OPTIONS, type ContactsConfig } from "@/lib/contacts/cards";
import { COLLECTED_BOOK, type ContactsSyncState } from "@/lib/contacts/sync";
import { SettingSelectRow, SettingsSection, SettingToggleRow } from "../shared";
import { calDavServerURL } from "../calendar/app-passwords";

interface ContactsGeneralProps {
  config: ContactsConfig;
  status?: ContactsSyncState;
  disabled: boolean;
  syncing: boolean;
  onChange: (patch: Partial<ContactsConfig>) => void;
  onSync: () => void;
}

function ContactsGeneral({ config, status, disabled, syncing, onChange, onSync }: ContactsGeneralProps) {
  const server = calDavServerURL();
  return (
    <>
      <SettingsSection
        title="Contact Sync"
        description="How your address books and the people in your mail are kept"
        icon={<RefreshCw className="size-4" />}
        action={
          <Button variant="outline" size="sm" className="rounded-xl" onClick={onSync} disabled={syncing}>
            {syncing ? <Loader2 className="mr-2 size-4 animate-spin" /> : <RefreshCw className="mr-2 size-4" />}
            Sync now
          </Button>
        }
      >
        <SettingToggleRow
          label="Sync contacts"
          description="Keep this browser's copy of your address books up to date"
          checked={config.enabled}
          onCheckedChange={(enabled) => onChange({ enabled })}
          disabled={disabled}
        />
        <SettingSelectRow
          label="Sync frequency"
          description="How often AirSend checks for changes while it is open"
          value={String(config.sync_interval)}
          onValueChange={(value) => onChange({ sync_interval: Number(value) })}
          options={[...CONTACT_SYNC_OPTIONS]}
          disabled={disabled || !config.enabled}
          triggerClassName="sm:w-[190px]"
        />
        <SettingToggleRow
          label="Add people from your mail"
          description={`Suggest whoever writes to you in To, Cc and Bcc, and keep them in “${COLLECTED_BOOK}”`}
          tooltip="Newsletters, notifications, no-reply addresses and mail in Spam or Trash are not added."
          icon={<UserPlus className="size-4 text-primary" />}
          checked={config.collect}
          onCheckedChange={(collect) => onChange({ collect })}
          disabled={disabled}
        />
        <div className="px-2 pt-3 text-xs text-muted-foreground" aria-live="polite">
          {status?.error ? (
            <span className="flex items-start gap-1.5 text-destructive">
              <AlertCircle className="mt-px size-3.5 shrink-0" />
              {status.error}
            </span>
          ) : status?.synced_at ? (
            `Last synced ${formatDistanceToNow(status.synced_at, { addSuffix: true })}`
          ) : (
            "Not synced yet"
          )}
        </div>
      </SettingsSection>

      {server && (
        <SettingsSection
          title="On Your Phone"
          description="The same contacts in iPhone Contacts, DAVx5 for Android, Thunderbird and the AirSend app"
          icon={<Smartphone className="size-4" />}
        >
          <div className="space-y-2 px-2 py-2 text-xs sm:text-sm text-muted-foreground">
            <p>
              Add a <span className="font-medium text-foreground">CardDAV</span> account with this server, your email
              address and an app password from{" "}
              <a href="#calendar" className="text-primary hover:underline">Settings → Calendar</a>:
            </p>
            <code className="block select-all break-all rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs text-foreground">
              {server}
            </code>
          </div>
        </SettingsSection>
      )}
    </>
  );
}

export default memo(ContactsGeneral);
