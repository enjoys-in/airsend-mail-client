"use client"

import * as React from "react"
import { Building2, KeyRound, ShieldCheck } from "lucide-react"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { EmptyState, Initials, Panel, Pill } from "@/components/h-panel/kit"
import {
    APPS,
    APP_META,
    ORIGIN_LABEL,
    ORIGIN_TONE,
    type AppName,
    type DirectoryUser,
} from "./types"

interface DirectoryUserSheetProps {
    user: DirectoryUser | null
    savingKey: string | null
    onOpenChange: (open: boolean) => void
    onUpdateAppRole: (userId: string, app: AppName, role: string) => void
    onUpdateSecurityPolicy: (
        userId: string,
        patch: { change_on_first_login?: boolean; passkey_enabled?: boolean; mfa_enforced?: boolean },
    ) => void
}

export function DirectoryUserSheet({
    user,
    savingKey,
    onOpenChange,
    onUpdateAppRole,
    onUpdateSecurityPolicy,
}: DirectoryUserSheetProps) {
    const origin = String(user?.account_origin || "internal").toLowerCase()

    return (
        <Sheet open={Boolean(user)} onOpenChange={onOpenChange}>
            <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
                {user && (
                    <>
                        <SheetHeader className="border-b border-border/70 px-6 py-5 text-left">
                            <div className="flex items-start gap-3 pr-6">
                                <Initials text={user.name || user.external_email || user.email} className="h-10 w-10 text-sm" />
                                <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <SheetTitle className="truncate text-base font-medium">
                                            {user.name || user.email.split("@")[0]}
                                        </SheetTitle>
                                        <Pill tone={ORIGIN_TONE[origin] ?? "neutral"}>
                                            {ORIGIN_LABEL[origin] ?? origin}
                                        </Pill>
                                        {user.org_name && <Pill tone="neutral">{user.org_name}</Pill>}
                                    </div>
                                    <SheetDescription className="truncate text-xs">
                                        {user.external_email
                                            ? `${user.external_email} · Internal UPN: ${user.email}`
                                            : user.email}
                                    </SheetDescription>
                                </div>
                            </div>
                        </SheetHeader>

                        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
                            {!user.org_id ? (
                                <Panel>
                                    <EmptyState
                                        icon={Building2}
                                        title="Organization required"
                                        description={`Domain "${user.domain_name || "unknown"}" is not attached to an organization. Attach it to an organization to manage per-app permissions and sign-in policies.`}
                                    />
                                </Panel>
                            ) : (
                                <>
                                    <div className="space-y-2.5">
                                        <div className="flex items-center gap-2">
                                            <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                                            <h3 className="text-sm font-medium">Application Access</h3>
                                        </div>
                                        <Panel className="overflow-hidden">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className="hover:bg-transparent">
                                                        <TableHead className="pl-4">Application</TableHead>
                                                        <TableHead>Status</TableHead>
                                                        <TableHead className="w-40 pr-4 text-right">Role</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {APPS.map((app) => {
                                                        const grant = user.apps?.[app]
                                                        const roleVal = grant?.role || "none"
                                                        const disabledByOrg = Boolean(grant && !grant.org_enabled)
                                                        const isSaving = savingKey === `${user.id}:${app}`

                                                        return (
                                                            <TableRow key={app}>
                                                                <TableCell className="pl-4">
                                                                    <div className="text-sm font-medium">{APP_META[app].label}</div>
                                                                    <div className="text-xs text-muted-foreground">
                                                                        {APP_META[app].description}
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell>
                                                                    {disabledByOrg ? (
                                                                        <Pill tone="amber">Disabled by org</Pill>
                                                                    ) : grant?.enabled ? (
                                                                        <Pill tone="green">Enabled</Pill>
                                                                    ) : (
                                                                        <Pill tone="neutral">Disabled</Pill>
                                                                    )}
                                                                </TableCell>
                                                                <TableCell className="pr-4 text-right">
                                                                    <Select
                                                                        value={roleVal}
                                                                        disabled={disabledByOrg || isSaving || roleVal === "owner"}
                                                                        onValueChange={(val) => onUpdateAppRole(user.id, app, val)}
                                                                    >
                                                                        <SelectTrigger className="ml-auto h-8 w-36 text-xs">
                                                                            <SelectValue />
                                                                        </SelectTrigger>
                                                                        <SelectContent>
                                                                            {roleVal === "owner" && (
                                                                                <SelectItem value="owner">Owner</SelectItem>
                                                                            )}
                                                                            <SelectItem value="member">Member</SelectItem>
                                                                            <SelectItem value="admin">Admin</SelectItem>
                                                                            <SelectItem value="none">Disabled</SelectItem>
                                                                        </SelectContent>
                                                                    </Select>
                                                                </TableCell>
                                                            </TableRow>
                                                        )
                                                    })}
                                                </TableBody>
                                            </Table>
                                        </Panel>
                                    </div>

                                    <div className="space-y-2.5">
                                        <div className="flex items-center gap-2">
                                            <KeyRound className="h-4 w-4 text-muted-foreground" />
                                            <h3 className="text-sm font-medium">Authentication &amp; Sign-In Policy</h3>
                                        </div>
                                        <Panel className="divide-y divide-border/70">
                                            <div className="flex items-center justify-between gap-4 px-4 py-3.5">
                                                <div className="space-y-0.5">
                                                    <div className="text-sm font-medium">Force Password Change</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        Require this user to update their password on next sign-in.
                                                    </div>
                                                </div>
                                                <Switch
                                                    checked={Boolean(user.security_policy?.change_on_first_login)}
                                                    disabled={savingKey === `${user.id}:security`}
                                                    onCheckedChange={(checked) =>
                                                        onUpdateSecurityPolicy(user.id, { change_on_first_login: checked })
                                                    }
                                                />
                                            </div>
                                            <div className="flex items-center justify-between gap-4 px-4 py-3.5">
                                                <div className="space-y-0.5">
                                                    <div className="text-sm font-medium">Passkey Sign-In</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        Allow passwordless WebAuthn passkeys for this account.
                                                    </div>
                                                </div>
                                                <Switch
                                                    checked={user.security_policy?.passkey_enabled !== false}
                                                    disabled={savingKey === `${user.id}:security`}
                                                    onCheckedChange={(checked) =>
                                                        onUpdateSecurityPolicy(user.id, { passkey_enabled: checked })
                                                    }
                                                />
                                            </div>
                                            <div className="flex items-center justify-between gap-4 px-4 py-3.5">
                                                <div className="space-y-0.5">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-medium">Enforce MFA (TOTP)</span>
                                                        <Pill tone={user.security_policy?.totp_enabled ? "green" : "neutral"}>
                                                            {user.security_policy?.totp_enabled ? "Enrolled" : "Not enrolled"}
                                                        </Pill>
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        Require a 6-digit authenticator verification step on login.
                                                    </div>
                                                </div>
                                                <Switch
                                                    checked={Boolean(user.security_policy?.mfa_enforced)}
                                                    disabled={savingKey === `${user.id}:security`}
                                                    onCheckedChange={(checked) =>
                                                        onUpdateSecurityPolicy(user.id, { mfa_enforced: checked })
                                                    }
                                                />
                                            </div>
                                        </Panel>
                                    </div>
                                </>
                            )}
                        </div>
                    </>
                )}
            </SheetContent>
        </Sheet>
    )
}
