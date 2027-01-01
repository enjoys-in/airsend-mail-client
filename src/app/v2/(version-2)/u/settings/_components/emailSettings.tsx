"use client";

import { memo, useState, useEffect, useCallback } from "react";
import type { EmailSettings as EmailSettingsType } from "@/lib/types/get-user-settings-response";
import { useSettingsPersist } from "@/hooks/use-settings-persist";
import { SettingsPageHeader, SaveSettingsBar } from "./shared";
import MessageToggles from "./messages/message-toggles";
import FooterSystemEmail from "./messages/footer-system-email";
import VoiceDictation from "./messages/voice-dictation";
import { MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useFeatureAccess } from "@/hooks/use-feature-access";

function EmailSettings({ email }: { email: string }) {
  const { settings, save, isSaving } = useSettingsPersist(email);
  // The mailbox settings here (email_settings: messages, quotas, footer, system mailbox) are an organization member's
  // admin's and not shown to them; voice dictation is per device and stays theirs
  const { isRestrictedSettings: orgManaged } = useFeatureAccess();

  const [local, setLocal] = useState<EmailSettingsType | undefined>(undefined);
  const [footerText, setFooterText] = useState("Sent with ❤️ by Airsend");
  const [systemReply, setSystemReply] = useState("This mailbox is read-only.");
  const [dirty, setDirty] = useState(false);

  // Sync from store on first load
  useEffect(() => {
    if (settings?.email_settings && !local) {
      setLocal(settings.email_settings);
      if (settings.email_settings.email_footer?.footer_text) {
        setFooterText(settings.email_settings.email_footer.footer_text);
      }
      if (settings.email_settings.system_email?.system_email_reply) {
        setSystemReply(settings.email_settings.system_email.system_email_reply);
      }
    }
  }, [settings?.email_settings, local]);

  const handleChange = useCallback(
    <K extends keyof EmailSettingsType>(key: K, value: EmailSettingsType[K]) => {
      setLocal((prev) => (prev ? { ...prev, [key]: value } : prev));
      setDirty(true);
    },
    [],
  );

  const handleSave = async () => {
    if (!local) return;
    const updated = {
      ...local,
      email_footer: { ...local.email_footer, footer_text: footerText.trim() },
      system_email: { ...local.system_email, system_email_reply: systemReply.trim() },
    };
    await save("email_settings", updated as EmailSettingsType);
    setLocal(updated as EmailSettingsType);
    setDirty(false);
  };

  const handleReset = useCallback(() => {
    if (settings?.email_settings) {
      setLocal(settings.email_settings);
      if (settings.email_settings.email_footer?.footer_text) {
        setFooterText(settings.email_settings.email_footer.footer_text);
      }
      if (settings.email_settings.system_email?.system_email_reply) {
        setSystemReply(settings.email_settings.system_email.system_email_reply);
      }
    }
    setDirty(false);
  }, [settings?.email_settings]);

  return (
    <div className="w-full space-y-8 animate-in fade-in duration-150">
      <SettingsPageHeader
        title="Messages and composing"
        description={
          orgManaged
            ? "Voice dictation on this device. Your organization admin sets how messages are handled."
            : "Fine-tune conversation grouping, spam behavior, sending thresholds, and system footers."
        }
        icon={<MessageSquare className="size-5" />}
        badge={<Badge variant="outline" className="text-xs font-normal">Messages</Badge>}
      />

      <div className="space-y-6">
        {!orgManaged && (
          <>
            <MessageToggles local={local} onChange={handleChange} />

            <FooterSystemEmail
              local={local}
              footerText={footerText}
              systemReply={systemReply}
              onFooterTextChange={setFooterText}
              onSystemReplyChange={setSystemReply}
              onChange={handleChange}
            />
          </>
        )}

        {/* Per device, applies at once: not part of the Save bar */}
        <VoiceDictation />
      </div>

      <SaveSettingsBar onSave={handleSave} onReset={handleReset} show={dirty && !orgManaged} isSaving={isSaving} />
    </div>
  );
}

export default memo(EmailSettings);
