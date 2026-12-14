"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchCurrentUser, setAccounts } from "@/store/slices/account";
import { useSettingsPersist } from "@/hooks/use-settings-persist";
import { useFeatureAccess } from "@/hooks/use-feature-access";
import { formatBytes } from "@/lib/utils";
import {
  SettingsPageHeader,
  SettingsSection,
  SettingToggleRow,
  SaveSettingsBar,
} from "./shared";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { User, HardDrive, ShieldCheck, Mail, Sparkles, ChevronDown, Crown, ArrowUpRight } from "lucide-react";

export default function ProfileSettings({ email }: { email: string }) {
  const { currAccount, accounts } = useAppSelector((state) => state.accounts);
  const { isUnderOrg: configUnderOrg } = useFeatureAccess();
  const dispatch = useAppDispatch();

  const planInfo = currAccount?.plan_info;
  const isUnderOrg = planInfo ? planInfo.is_under_org : Boolean(currAccount?.hasOrgs || configUnderOrg);
  const isFreePlan = planInfo ? planInfo.is_free_plan : !isUnderOrg;
  const footerLocked = !isUnderOrg && isFreePlan;
  const defaultFooterEnabled = isUnderOrg ? false : true;

  const [selectedEmail, setSelectedEmail] = useState(
    currAccount?.email || email,
  );

  const selectedAccount = useMemo(
    () => accounts.find((acc) => acc.email === selectedEmail) || currAccount,
    [selectedEmail, accounts, currAccount],
  );

  const { settings, saveMultiple, isSaving } =
    useSettingsPersist(selectedEmail);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<{ display_name: string }>({ defaultValues: { display_name: "" } });

  const [footerEnabled, setFooterEnabled] = useState(defaultFooterEnabled);
  const [secureEmailEnabled, setSecureEmailEnabled] = useState(false);

  const resolvedSavedFooter = isUnderOrg
    ? Boolean(settings?.email_settings?.email_footer?.footer_enabled === true)
    : footerLocked
      ? true
      : (settings?.email_settings?.email_footer?.footer_enabled ?? true);

  /* ---- sync from store on load / account switch ---- */
  useEffect(() => {
    if (settings) {
      reset({
        display_name:
          settings.user?.display_name || selectedAccount?.name || "",
      });
      setFooterEnabled(resolvedSavedFooter);
      setSecureEmailEnabled(
        settings.email_settings?.secure_email_enabled ?? false,
      );
    }
  }, [settings, selectedAccount, reset, resolvedSavedFooter]);

  /* ---- dirty tracking ---- */
  const watchedName = watch("display_name");
  const storedName =
    settings?.user?.display_name || selectedAccount?.name || "";
  const nameChanged = watchedName !== storedName;
  const footerChanged = !footerLocked && footerEnabled !== resolvedSavedFooter;
  const secureChanged =
    secureEmailEnabled !==
    (settings?.email_settings?.secure_email_enabled ?? false);
  const dirty = nameChanged || footerChanged || secureChanged;

  const handleReset = () => {
    if (settings) {
      reset({
        display_name: settings.user?.display_name || selectedAccount?.name || "",
      });
      setFooterEnabled(resolvedSavedFooter);
      setSecureEmailEnabled(settings.email_settings?.secure_email_enabled ?? false);
    }
  };

  /* ---- save handler ---- */
  const onSave = async (data: { display_name: string }) => {
    if (!selectedAccount) return;

    const updates: Record<string, any> = {};
    const storeUpdates: Record<string, any> = {};

    if (nameChanged) {
      const updatedUser = { ...settings?.user, display_name: data.display_name };
      updates["settings.user"] = updatedUser;
      storeUpdates.user = updatedUser;
    }

    if (footerChanged || secureChanged) {
      const updatedEmail = {
        ...settings?.email_settings,
        secure_email_enabled: secureEmailEnabled,
        email_footer: {
          ...settings?.email_settings?.email_footer,
          footer_enabled: footerEnabled,
        },
      };
      updates["settings.email_settings"] = updatedEmail;
      storeUpdates.email_settings = updatedEmail;
    }

    if (Object.keys(updates).length > 0) {
      await saveMultiple(updates, storeUpdates);
    }

    if (nameChanged) {
      dispatch(fetchCurrentUser());
      dispatch(
        setAccounts(
          accounts.map((acc) =>
            acc.email === selectedAccount.email
              ? { ...acc, name: data.display_name }
              : acc,
          ),
        ),
      );
    }
  };

  const usage = Number(settings?.usage ?? 0);
  const limit = Number(settings?.mailbox_size ?? 0);
  const percentUsed = limit > 0 ? Math.min(100, Math.round((usage / limit) * 100)) : 0;

  return (
    <div className="w-full space-y-8 animate-in fade-in duration-150">
      <SettingsPageHeader
        title="Account and password"
        description="Manage your profile information, display name, mailbox quota, and outgoing email branding."
        icon={<User className="size-5" />}
        badge={<Badge variant="outline" className="text-xs font-normal">Profile</Badge>}
      />

      <form onSubmit={handleSubmit(onSave)} className="space-y-6">
        {/* Account Identity Section */}
        <SettingsSection
          title="Account Identity"
          description="Your public display name and currently active sending mailbox."
          icon={<Mail className="size-4" />}
        >
          <div className="space-y-4 pt-1">
            {/* Email Address */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2">
              <div className="space-y-0.5">
                <Label className="text-sm sm:text-base font-medium text-foreground">
                  Active Account
                </Label>
                <p className="text-xs text-muted-foreground">
                  Switch account to configure separate display preferences
                </p>
              </div>
              <div className="w-full sm:w-[280px]">
                {accounts.length === 0 ? (
                  <Input
                    value={currAccount?.email || email || ""}
                    readOnly
                    className="w-full text-xs sm:text-sm bg-muted/40 font-mono"
                  />
                ) : (
                  <Select value={selectedEmail || currAccount?.email || email || undefined} onValueChange={setSelectedEmail}>
                    <SelectTrigger className="w-full text-xs sm:text-sm bg-background/80 border-border/80 rounded-xl shadow-2xs flex items-center justify-between">
                      <SelectValue
                        placeholder={currAccount?.email || email || "Select email"}
                      >
                        {selectedAccount?.email || currAccount?.email || email}
                      </SelectValue>
                      <ChevronDown className="h-3.5 w-3.5 opacity-50 shrink-0 ml-1.5" />
                    </SelectTrigger>
                    <SelectContent>
                      {accounts.map((acc) => (
                        <SelectItem key={acc.email} value={acc.email} className="text-xs sm:text-sm">
                          <div className="flex items-center gap-2">
                            <span className="truncate">{acc.email}</span>
                            {acc.email === currAccount?.email && (
                              <Badge variant="secondary" className="text-[10px] py-0 px-1.5 ml-auto">
                                Active
                              </Badge>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>

            {/* Display Name */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 py-2 border-t border-border/40">
              <div className="space-y-0.5 max-w-sm">
                <Label htmlFor="display-name" className="text-sm sm:text-base font-medium text-foreground">
                  Display Name
                </Label>
                <p className="text-xs text-muted-foreground">
                  The sender name that recipients will see on incoming emails
                </p>
              </div>
              <div className="w-full sm:w-[280px] space-y-1">
                <Input
                  id="display-name"
                  placeholder="e.g. John Doe"
                  {...register("display_name", { required: true })}
                  className="w-full text-xs sm:text-sm bg-background/80 border-border/80 rounded-xl shadow-2xs"
                />
                {errors.display_name && (
                  <p className="text-destructive text-xs font-medium">
                    Display name is required.
                  </p>
                )}
              </div>
            </div>
          </div>
        </SettingsSection>

        {/* Storage Quota Section */}
        <SettingsSection
          title="Mailbox Storage"
          description="Storage space allocated for your emails, attachments, and synced files."
          icon={<HardDrive className="size-4" />}
          badge={
            <Badge
              variant={percentUsed > 85 ? "destructive" : "secondary"}
              className="text-[11px] font-medium"
            >
              {percentUsed}% Used
            </Badge>
          }
        >
          <div className="space-y-4 pt-1">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="text-muted-foreground">Used: <strong className="text-foreground">{formatBytes(usage)}</strong></span>
                <span className="text-muted-foreground">Total: <strong className="text-foreground">{limit > 0 ? formatBytes(limit) : "Unlimited"}</strong></span>
              </div>
              <Progress value={percentUsed} className="h-2 rounded-full" />
              <div className="flex items-center justify-between text-xs text-muted-foreground/70">
                <span>0 MB</span>
                <span>{limit > 0 ? `${formatBytes(Math.max(0, limit - usage))} remaining` : "No limit set"}</span>
              </div>
            </div>
          </div>
        </SettingsSection>

        {/* Email Branding Section */}
        <SettingsSection
          title="Email Branding"
          description="Configure signatures, footers, and verification badges appended to outgoing emails."
          icon={<Sparkles className="size-4" />}
        >
          <div className="space-y-2">
            <SettingToggleRow
              label="Airsend Mail footer"
              description={
                isUnderOrg
                  ? "Disabled by default for organization accounts."
                  : footerLocked
                    ? "Appends 'Sent with Airsend Mail' (with a link) to outgoing messages. Upgrade to a paid plan to remove."
                    : "Appends 'Sent with Airsend Mail' to outgoing messages"
              }
              tooltip="Includes 'Sent with Airsend Mail' with a link at the bottom of outgoing emails"
              checked={isUnderOrg ? false : footerLocked ? true : footerEnabled}
              disabled={isUnderOrg || footerLocked}
              onCheckedChange={(checked) => {
                if (isUnderOrg || footerLocked) return;
                setFooterEnabled(checked);
              }}
              badge={
                isUnderOrg ? (
                  <Badge variant="secondary" className="text-[10px]">
                    Disabled in Org
                  </Badge>
                ) : footerLocked ? (
                  <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-600 dark:text-amber-400">
                    <Crown className="size-2.5 mr-1" /> Paid Feature
                  </Badge>
                ) : null
              }
            />
            {footerLocked && (
              <div className="mx-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs">
                <span className="text-muted-foreground">
                  The Airsend Mail footer is enabled on Free personal accounts. Upgrade to remove it from outgoing messages.
                </span>
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline shrink-0"
                >
                  Upgrade plan <ArrowUpRight className="size-3.5" />
                </Link>
              </div>
            )}
            <SettingToggleRow
              label="Secure email badge"
              description="Includes a verified secure transport badge in the footer"
              tooltip="Shows 'Sent with Airsend Mail secure email' in the footer"
              checked={secureEmailEnabled}
              onCheckedChange={setSecureEmailEnabled}
              badge={
                <span className="inline-flex items-center gap-1 text-[10px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full">
                  <ShieldCheck className="size-3" />
                  Verified
                </span>
              }
            />
          </div>
        </SettingsSection>

        <SaveSettingsBar
          onSave={handleSubmit(onSave)}
          onReset={handleReset}
          show={dirty}
          isSaving={isSaving}
        />
      </form>
    </div>
  );
}
