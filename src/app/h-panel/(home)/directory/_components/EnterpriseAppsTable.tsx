"use client"

import * as React from "react"
import { Building2 } from "lucide-react"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { EmptyState, Pill, RowsSkeleton, Section } from "@/components/h-panel/kit"
import { APPS, APP_META, type AppName, type OrgSummary } from "./types"

interface EnterpriseAppsTableProps {
    orgs: OrgSummary[]
    selectedOrgId: string
    onSelectOrgId: (orgId: string) => void
    orgApps: Record<string, boolean>
    loading: boolean
    onToggleApp: (app: AppName, enabled: boolean) => void
}

export function EnterpriseAppsTable({
    orgs,
    selectedOrgId,
    onSelectOrgId,
    orgApps,
    loading,
    onToggleApp,
}: EnterpriseAppsTableProps) {
    return (
        <Section
            flush
            title="Organization enterprise applications"
            description="Disable an application here to turn it off across every account in the selected organization."
            actions={
                orgs.length > 0 ? (
                    <Select value={selectedOrgId} onValueChange={onSelectOrgId}>
                        <SelectTrigger className="h-9 w-60 text-sm">
                            <SelectValue placeholder="Select organization" />
                        </SelectTrigger>
                        <SelectContent>
                            {orgs.map((o) => (
                                <SelectItem key={o.id} value={String(o.id)}>
                                    {o.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                ) : undefined
            }
        >
            {orgs.length === 0 ? (
                <EmptyState
                    icon={Building2}
                    title="No organizations found"
                    description="Create an organization first to configure organization-wide application access."
                />
            ) : loading ? (
                <RowsSkeleton rows={6} />
            ) : (
                <div className="max-h-[520px] overflow-auto">
                    <Table>
                        <TableHeader className="sticky top-0 z-10 bg-card">
                            <TableRow className="hover:bg-transparent">
                                <TableHead className="pl-5">Application</TableHead>
                                <TableHead>Scope</TableHead>
                                <TableHead>Org Policy</TableHead>
                                <TableHead className="pr-5 text-right">Enabled</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {APPS.map((app) => {
                                const isEnabled = orgApps[app] !== false
                                return (
                                    <TableRow key={app}>
                                        <TableCell className="pl-5">
                                            <div className="text-sm font-medium">{APP_META[app].label}</div>
                                            <div className="text-xs text-muted-foreground">
                                                {APP_META[app].description}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm text-muted-foreground">
                                            All org members &amp; guests
                                        </TableCell>
                                        <TableCell>
                                            <Pill tone={isEnabled ? "green" : "amber"}>
                                                {isEnabled ? "Enabled" : "Disabled org-wide"}
                                            </Pill>
                                        </TableCell>
                                        <TableCell className="pr-5 text-right">
                                            <div className="inline-flex justify-end">
                                                <Switch
                                                    checked={isEnabled}
                                                    onCheckedChange={(checked) => onToggleApp(app, checked)}
                                                    aria-label={`Toggle ${APP_META[app].label}`}
                                                />
                                            </div>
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
