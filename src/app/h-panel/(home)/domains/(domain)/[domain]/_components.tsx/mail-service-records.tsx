"use client"

import * as React from "react"
import { Check, Copy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Pill, type Tone } from "@/components/h-panel/kit"
import type { DNSRecords } from "@/lib/types/mail.interface"
import type { MailServiceRecord, MailServiceStatus, RecordState } from "@/lib/types/mail-services"
import { REQUIRED_RECORD_KEYS } from "@/lib/types/domain-tools"

export const RECORD_STATE: Record<RecordState, { label: string; tone: Tone }> = {
    ok: { label: "OK", tone: "green" },
    missing: { label: "Missing", tone: "amber" },
    wrong: { label: "Wrong", tone: "red" },
    unknown: { label: "Couldn't check", tone: "neutral" },
}

export const SERVICE_STATUS: Record<MailServiceStatus, { label: string; tone: Tone }> = {
    ok: { label: "Working", tone: "green" },
    missing: { label: "Records missing", tone: "amber" },
    error: { label: "Problem", tone: "red" },
    unknown: { label: "Couldn't check", tone: "neutral" },
    off: { label: "Off", tone: "neutral" },
    unavailable: { label: "Not available", tone: "neutral" },
}

export function CopyValue({ value, label }: { value: string; label: string }) {
    const [copied, setCopied] = React.useState(false)
    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            aria-label={`Copy ${label}`}
            onClick={() => {
                void navigator.clipboard?.writeText(value).then(() => {
                    setCopied(true)
                    window.setTimeout(() => setCopied(false), 1500)
                })
            }}
        >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
        </Button>
    )
}

/** The records of one service: what to publish, whether DNS has it, and the API's sentence when it doesn't. */
export function ServiceRecordsTable({ records }: { records: MailServiceRecord[] }) {
    return (
        <div className="overflow-x-auto">
            <Table>
                <TableHeader>
                    <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-5">Type</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Value</TableHead>
                        <TableHead className="pr-5">Status</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {records.map((record) => {
                        const meta = RECORD_STATE[record.state]
                        return (
                            <React.Fragment key={`${record.type} ${record.name} ${record.value}`}>
                                <TableRow className={record.message ? "border-b-0" : undefined}>
                                    <TableCell className="pl-5">
                                        <Pill>{record.type}</Pill>
                                    </TableCell>
                                    <TableCell>
                                        <span className="flex items-center gap-1 font-mono text-sm">
                                            <span className="break-all">{record.name}</span>
                                            <CopyValue value={record.name} label="name" />
                                        </span>
                                    </TableCell>
                                    <TableCell>
                                        <span className="flex items-center gap-1">
                                            <code className="max-w-[420px] break-all whitespace-pre-wrap font-mono text-sm">{record.value}</code>
                                            <CopyValue value={record.value} label="value" />
                                        </span>
                                    </TableCell>
                                    <TableCell className="pr-5">
                                        <Pill tone={meta.tone}>{meta.label}</Pill>
                                    </TableCell>
                                </TableRow>
                                {record.message && (
                                    <TableRow className="hover:bg-transparent">
                                        <TableCell colSpan={4} className="pl-5 pt-0 pb-3">
                                            <p
                                                className={
                                                    record.state === "wrong"
                                                        ? "text-xs text-red-700 dark:text-red-400"
                                                        : record.state === "missing"
                                                          ? "text-xs text-amber-700 dark:text-amber-400"
                                                          : "text-xs text-muted-foreground"
                                                }
                                            >
                                                {record.message}
                                            </p>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </React.Fragment>
                        )
                    })}
                </TableBody>
            </Table>
        </div>
    )
}

/**
 * Older APIs list the old optional MTA-STS / autoconfig records (STS_TXT, STS_CNAME, AUTO_CFG, AUTO_DIS) on
 * GET /domain/:id, which point at hosts nothing serves. A record with a `key` (newer APIs) is kept only when it is one
 * of the required four (MX, SPF, DKIM, DMARC). Without a key they are recognised by name: optional records named
 * `_mta-sts.`, `mta-sts.`, `autoconfig.` or `autodiscover.` + the domain. Every other record is kept as it is.
 */
export function withoutOldServiceRecords(records: DNSRecords[], domain: string): DNSRecords[] {
    const d = domain.trim().toLowerCase().replace(/\.$/, "")
    const old = new Set(["_mta-sts", "mta-sts", "autoconfig", "autodiscover"].map((label) => `${label}.${d}`))
    const isOld = (record: DNSRecords) =>
        typeof record?.key === "string" && record.key
            ? !(REQUIRED_RECORD_KEYS as readonly string[]).includes(record.key)
            : record?.optional === true && old.has(String(record.name ?? "").trim().toLowerCase().replace(/\.$/, ""))
    return records
        .map((record) => (Array.isArray(record) ? (record as DNSRecords[]).filter((r) => !isOld(r)) : record) as DNSRecords)
        .filter((record) => (Array.isArray(record) ? true : !isOld(record)))
}
