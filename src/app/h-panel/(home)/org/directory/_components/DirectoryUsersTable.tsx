"use client"

import * as React from "react"
import { RefreshCw, Search, SlidersHorizontal, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { EmptyState, Initials, Pill, RowsSkeleton, Section } from "@/components/h-panel/kit"
import { APPS, APP_META, ORIGIN_LABEL, ORIGIN_TONE, type DirectoryUser } from "./types"

interface DirectoryUsersTableProps {
    users: DirectoryUser[]
    loading: boolean
    originFilter: string
    onOriginFilterChange: (value: string) => void
    onSelectUser: (user: DirectoryUser) => void
    onRefresh: () => void
}

export function DirectoryUsersTable({
    users,
    loading,
    originFilter,
    onOriginFilterChange,
    onSelectUser,
    onRefresh,
}: DirectoryUsersTableProps) {
    const [searchQuery, setSearchQuery] = React.useState("")
    const [orgFilter, setOrgFilter] = React.useState("all")

    const orgOptions = React.useMemo(() => {
        const names = new Set<string>()
        for (const u of users) {
            if (u.org_name) names.add(u.org_name)
        }
        return Array.from(names).sort((a, b) => a.localeCompare(b))
    }, [users])

    const filteredUsers = React.useMemo(() => {
        const q = searchQuery.trim().toLowerCase()
        return users.filter((u) => {
            if (orgFilter === "__none__" && u.org_id) return false
            if (orgFilter !== "all" && orgFilter !== "__none__" && u.org_name !== orgFilter) return false
            if (!q) return true
            return (
                (u.name || "").toLowerCase().includes(q) ||
                u.email.toLowerCase().includes(q) ||
                (u.external_email || "").toLowerCase().includes(q) ||
                (u.org_name || "").toLowerCase().includes(q) ||
                (u.domain_name || "").toLowerCase().includes(q)
            )
        })
    }, [users, searchQuery, orgFilter])

    return (
        <Section
            flush
            title="Directory accounts"
            description={`${filteredUsers.length} of ${users.length} accounts shown`}
            actions={
                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-52 sm:w-64">
                        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search name, email, domain..."
                            className="h-9 pl-8 text-sm"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <Select value={originFilter} onValueChange={onOriginFilterChange}>
                        <SelectTrigger className="h-9 w-40 text-sm">
                            <SelectValue placeholder="Origin" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All accounts</SelectItem>
                            <SelectItem value="internal">Internal users</SelectItem>
                            <SelectItem value="external">External accounts</SelectItem>
                            <SelectItem value="guest">Guests</SelectItem>
                        </SelectContent>
                    </Select>
                    <Select value={orgFilter} onValueChange={setOrgFilter}>
                        <SelectTrigger className="h-9 w-44 text-sm">
                            <SelectValue placeholder="All organizations" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All organizations</SelectItem>
                            {orgOptions.map((name) => (
                                <SelectItem key={name} value={name}>
                                    {name}
                                </SelectItem>
                            ))}
                            <SelectItem value="__none__">No organization</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 gap-1.5"
                        onClick={onRefresh}
                        disabled={loading}
                    >
                        <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                        Refresh
                    </Button>
                </div>
            }
        >
            {loading ? (
                <RowsSkeleton rows={6} />
            ) : filteredUsers.length === 0 ? (
                <EmptyState
                    icon={Users}
                    title={users.length === 0 ? "No directory accounts found" : "No accounts match your filter"}
                    description={
                        users.length === 0
                            ? "Accounts created across your domains and guest invitations will appear here."
                            : "Try clearing the search query or switching the origin filter."
                    }
                />
            ) : (
                <div className="max-h-[560px] overflow-auto">
                    <Table>
                        <TableHeader className="sticky top-0 z-10 bg-card">
                            <TableRow className="hover:bg-transparent">
                                <TableHead className="pl-5">Account</TableHead>
                                <TableHead>Origin</TableHead>
                                <TableHead>Organization / Domain</TableHead>
                                <TableHead>Application Access</TableHead>
                                <TableHead>Sign-In Policy</TableHead>
                                <TableHead className="w-[1%] pr-5 text-right">
                                    <span className="sr-only">Actions</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredUsers.map((u) => {
                                const origin = String(u.account_origin || "internal").toLowerCase()
                                const enabledApps = APPS.filter((app) => u.apps?.[app]?.enabled)
                                const adminApps = APPS.filter((app) => {
                                    const role = u.apps?.[app]?.role
                                    return role === "admin" || role === "owner"
                                })
                                const passkeyOn = u.security_policy?.passkey_enabled !== false
                                const mfaEnforced = Boolean(u.security_policy?.mfa_enforced)
                                const totpEnrolled = Boolean(u.security_policy?.totp_enabled)
                                const mustResetPwd = Boolean(u.security_policy?.change_on_first_login)

                                return (
                                    <TableRow
                                        key={u.id}
                                        className="cursor-pointer"
                                        onClick={() => onSelectUser(u)}
                                    >
                                        <TableCell className="pl-5">
                                            <div className="flex items-center gap-3">
                                                <Initials text={u.name || u.external_email || u.email} />
                                                <div className="min-w-0">
                                                    <div className="truncate text-sm font-medium">
                                                        {u.name || u.email.split("@")[0]}
                                                    </div>
                                                    <div className="truncate text-xs text-muted-foreground">
                                                        {u.external_email || u.email}
                                                    </div>
                                                    {u.external_email && (
                                                        <div className="truncate font-mono text-[11px] text-muted-foreground/80">
                                                            {u.email}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <Pill tone={ORIGIN_TONE[origin] ?? "neutral"}>
                                                    {ORIGIN_LABEL[origin] ?? origin}
                                                </Pill>
                                                {(u.shared_mailbox_count ?? 0) > 0 && (
                                                    <Pill tone="neutral">
                                                        {u.shared_mailbox_count} shared
                                                    </Pill>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="min-w-0">
                                                {u.org_name ? (
                                                    <div className="truncate text-sm">{u.org_name}</div>
                                                ) : (
                                                    <Pill tone="amber">No organization</Pill>
                                                )}
                                                {u.domain_name && (
                                                    <div className="truncate text-xs text-muted-foreground">
                                                        {u.domain_name}
                                                    </div>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            {!u.org_id ? (
                                                <span className="text-xs text-muted-foreground">Attach org to configure</span>
                                            ) : (
                                                <div className="flex flex-wrap items-center gap-1">
                                                    <Pill tone={enabledApps.length > 0 ? "green" : "neutral"}>
                                                        {enabledApps.length}/{APPS.length} enabled
                                                    </Pill>
                                                    {adminApps.map((app) => (
                                                        <Pill key={app} tone="blue">
                                                            {APP_META[app].label}
                                                        </Pill>
                                                    ))}
                                                </div>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            {!u.org_id ? (
                                                <span className="text-xs text-muted-foreground">—</span>
                                            ) : (
                                                <div className="flex flex-wrap items-center gap-1">
                                                    <Pill tone={passkeyOn ? "green" : "neutral"}>
                                                        Passkey {passkeyOn ? "on" : "off"}
                                                    </Pill>
                                                    {mfaEnforced && (
                                                        <Pill tone={totpEnrolled ? "green" : "amber"}>
                                                            {totpEnrolled ? "MFA active" : "MFA required"}
                                                        </Pill>
                                                    )}
                                                    {mustResetPwd && (
                                                        <Pill tone="amber">Reset pwd</Pill>
                                                    )}
                                                </div>
                                            )}
                                        </TableCell>
                                        <TableCell className="pr-5 text-right">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    onSelectUser(u)
                                                }}
                                            >
                                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                                Manage
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                )
                            })}
                        </TableBody>
                    </Table>
                </div>
            )}
        </Section>
    )
}
