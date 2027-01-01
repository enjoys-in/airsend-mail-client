"use client"

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { CrownIcon, UserCircle, Mail, Plus, Trash2, ArrowUpRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAppSelector } from '@/store/hooks';
import { useSettingsPersist } from '@/hooks/use-settings-persist';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { toast } from 'sonner';
import { SettingsPageHeader, SettingsSection } from './shared';

const FREE_MAX_ALIASES = 1; // Main address + 1 alias

export default function MyAddresses() {
    const { currAccount } = useAppSelector((state) => state.accounts);
    const { isUnderOrg: configUnderOrg, isGuest } = useFeatureAccess();
    const { settings, save, isSaving } = useSettingsPersist(currAccount?.email);
    const [newAlias, setNewAlias] = useState("");

    const planInfo = currAccount?.plan_info;
    const isUnderOrg = planInfo ? planInfo.is_under_org : Boolean(currAccount?.hasOrgs || configUnderOrg);
    const isFreePlan = planInfo ? planInfo.is_free_plan : !isUnderOrg;
    const maxAliases = planInfo ? planInfo.max_aliases : (isFreePlan ? FREE_MAX_ALIASES : null);

    const aliases = useMemo<string[]>(() => {
        const list = Array.isArray(settings?.aliases) ? settings.aliases : [];
        const primary = String(currAccount?.email || "").trim().toLowerCase();
        return Array.from(new Set(list.map((a) => String(a).trim().toLowerCase()).filter((a) => a && a !== primary)));
    }, [settings?.aliases, currAccount?.email]);

    const limitReached = maxAliases !== null && aliases.length >= maxAliases;
    // An organization member: their admin decides whether they add aliases themselves, and how many. A guest never
    // does (the API refuses their aliases whatever their domain)
    const orgLimits = isUnderOrg ? planInfo?.org_limits : undefined;
    const orgManaged = isGuest || (!!orgLimits && !orgLimits.aliases_allowed);
    const orgLimited = !!orgLimits && orgLimits.aliases_allowed && maxAliases !== null;

    const handleAddAlias = async (e: React.FormEvent) => {
        e.preventDefault();
        if (orgManaged) {
            toast.error("Your organization admin manages your aliases.");
            return;
        }
        if (limitReached) {
            toast.error(orgLimited
                ? `Your organization allows at most ${maxAliases} alias${maxAliases === 1 ? "" : "es"} for this mailbox.`
                : `Free plan allows at most ${maxAliases} alias (main + 1 alias). Upgrade to add more.`);
            return;
        }
        const trimmed = newAlias.trim().toLowerCase();
        if (!trimmed) return;

        const domain = currAccount?.email?.split("@")[1] || currAccount?.domain_name;
        const candidate = trimmed.includes("@") ? trimmed : domain ? `${trimmed}@${domain}` : trimmed;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate)) {
            toast.error("Please enter a valid alias email address");
            return;
        }
        if (candidate === currAccount?.email?.toLowerCase()) {
            toast.error("This is already your main address");
            return;
        }
        if (aliases.includes(candidate)) {
            toast.error("This alias is already added");
            return;
        }

        await save("aliases", [...aliases, candidate]);
        setNewAlias("");
    };

    const handleRemoveAlias = async (aliasToRemove: string) => {
        await save(
            "aliases",
            aliases.filter((a) => a !== aliasToRemove),
        );
    };

    return (
        <div className="w-full space-y-8 animate-in fade-in duration-150">
            <SettingsPageHeader
                title="Identity and addresses"
                description="Manage your email addresses, sending identities, and connected aliases."
                icon={<UserCircle className="size-5" />}
                badge={<Badge variant="outline" className="text-xs font-normal">Identities</Badge>}
                action={isUnderOrg || isGuest ? undefined : (
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="rounded-xl h-9 text-xs sm:text-sm font-medium border-border/80"
                    >
                        <Link href="/pricing">
                            <CrownIcon className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
                            Get More Aliases
                        </Link>
                    </Button>
                )}
            />

            <SettingsSection
                title="Configured Addresses & Aliases"
                description={
                    orgManaged
                        ? "Your organization admin manages your aliases."
                        : orgLimited
                          ? `Your organization allows up to ${maxAliases} alias${maxAliases === 1 ? "" : "es"} for this mailbox (${aliases.length}/${maxAliases} used).`
                          : maxAliases !== null
                            ? `Free plan includes your main address + up to ${maxAliases} alias (${aliases.length}/${maxAliases} alias used).`
                            : "Addresses associated with your Airsend Mail account"
                }
                icon={<Mail className="size-4" />}
                badge={
                    <Badge variant={limitReached ? "destructive" : "secondary"} className="text-[11px] font-medium">
                        {orgManaged
                            ? `${aliases.length} Aliases`
                            : orgLimited
                              ? `${aliases.length} / ${maxAliases} Aliases`
                              : maxAliases !== null ? `${aliases.length} / ${maxAliases} Alias (Main + 1)` : `${aliases.length} Aliases`}
                    </Badge>
                }
            >
                <div className="space-y-4 pt-2">
                    {/* Add Alias Form (not for an organization member whose admin manages their aliases) */}
                    {!orgManaged && (
                    <form onSubmit={handleAddAlias} className="flex flex-col sm:flex-row gap-2">
                        <Input
                            value={newAlias}
                            onChange={(e) => setNewAlias(e.target.value)}
                            placeholder={
                                currAccount?.email?.includes("@")
                                    ? `Add alias (e.g. sales@${currAccount.email.split("@")[1]})`
                                    : "Add alias email"
                            }
                            disabled={limitReached || isSaving}
                            className="h-9 text-xs sm:text-sm bg-background/80 border-border/80 rounded-xl"
                        />
                        <Button
                            type="submit"
                            size="sm"
                            disabled={limitReached || isSaving || !newAlias.trim()}
                            className="h-9 px-4 rounded-xl gap-1.5 shrink-0"
                        >
                            <Plus className="size-3.5" />
                            Add Alias
                        </Button>
                    </form>
                    )}

                    {limitReached && orgLimited && (
                        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-muted-foreground">
                            Your organization&apos;s alias limit for this mailbox is reached. Ask your admin for more.
                        </div>
                    )}

                    {limitReached && !orgManaged && !orgLimited && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs">
                            <span className="text-muted-foreground">
                                Free plan limit reached: maximum 1 alias allowed per account (main address + 1 alias).
                            </span>
                            <Link
                                href="/pricing"
                                className="inline-flex items-center gap-1 font-medium text-primary hover:underline shrink-0"
                            >
                                Upgrade plan <ArrowUpRight className="size-3.5" />
                            </Link>
                        </div>
                    )}

                    {/* Address List */}
                    <div className="rounded-xl border border-border/60 overflow-hidden">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-border/60 bg-muted/40 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    <th className="py-3 px-4">Address</th>
                                    <th className="py-3 px-4">Type</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/40 text-sm">
                                {currAccount?.email && (
                                    <tr className="hover:bg-muted/30 transition-colors">
                                        <td className="py-3.5 px-4 font-medium text-foreground">
                                            <div className="flex items-center gap-2.5">
                                                <div className="size-8 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                                    <Mail className="size-4" />
                                                </div>
                                                <div className="min-w-0">
                                                    <span className="truncate block font-mono text-xs sm:text-sm">
                                                        {currAccount.email}
                                                    </span>
                                                    {currAccount.name && (
                                                        <span className="text-xs text-muted-foreground block truncate">
                                                            {currAccount.name}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="flex flex-wrap gap-1.5">
                                                <Badge variant="default" className="text-[10px] uppercase font-semibold">
                                                    Main
                                                </Badge>
                                                <Badge variant="outline" className="text-[10px] uppercase font-semibold text-primary border-primary/40">
                                                    Active
                                                </Badge>
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4 text-right text-xs text-muted-foreground">
                                            Primary
                                        </td>
                                    </tr>
                                )}
                                {aliases.map((alias) => (
                                    <tr key={alias} className="hover:bg-muted/30 transition-colors">
                                        <td className="py-3.5 px-4 font-medium text-foreground">
                                            <div className="flex items-center gap-2.5">
                                                <div className="size-8 rounded-full bg-muted text-muted-foreground flex items-center justify-center shrink-0">
                                                    <Mail className="size-4" />
                                                </div>
                                                <span className="truncate block font-mono text-xs sm:text-sm">
                                                    {alias}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <Badge variant="secondary" className="text-[10px] uppercase font-semibold">
                                                Alias
                                            </Badge>
                                        </td>
                                        <td className="py-3.5 px-4 text-right">
                                            {orgManaged ? (
                                                <span className="text-xs text-muted-foreground">Set by your admin</span>
                                            ) : (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                disabled={isSaving}
                                                onClick={() => handleRemoveAlias(alias)}
                                                className="h-8 rounded-lg text-xs text-destructive hover:text-destructive"
                                            >
                                                <Trash2 className="size-3.5 mr-1" />
                                                Remove
                                            </Button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {aliases.length === 0 && (
                        <div className="text-center py-4 text-xs text-muted-foreground">
                            No secondary aliases configured yet.
                        </div>
                    )}
                </div>
            </SettingsSection>
        </div>
    );
}
