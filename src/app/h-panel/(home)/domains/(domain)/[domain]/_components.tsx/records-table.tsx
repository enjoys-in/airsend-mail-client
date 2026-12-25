import React from 'react'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"

import { DNSRecords, } from '@/lib/types/mail.interface';
import { dnsRecordsValue } from '@/lib/utils';
import { Pill } from '@/components/h-panel/kit';
import CopyToClipboard from '@/components/common/copyToClipboard';
const RecordsTable = ({ records }: { records: DNSRecords[] }) => {

    return (
        <div className="overflow-x-auto">
            <Table>
                <TableHeader>
                    <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-5">Type</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Server / Content / Target</TableHead>
                        <TableHead>TTL</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead className="pr-5">Status</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {records?.map((record, index) => (
                        <React.Fragment key={index}>
                            {Array.isArray(record) ? record.length > 0 && record.map((record, index) => (
                                <RecordRows key={index} record={record} />
                            )) :
                                <RecordRows record={record} />}
                        </React.Fragment>
                    ))
                    }
                </TableBody>
            </Table>
        </div>

    )
}

export default RecordsTable

/** The record, then what Verify found (why it fails, or what is risky) on a row of its own. */
const RecordRows = ({ record }: { record: DNSRecords }) => {
    const reason = record?.check && !record.check.ok ? record.check.reason : undefined
    const warnings = record?.check?.warnings ?? []
    return (
        <>
            <TableRow className={reason || warnings.length ? "border-b-0" : undefined}>
                <CustomTableCell record={record} />
            </TableRow>
            {(reason || warnings.length > 0) && (
                <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6} className="pl-5 pt-0 pb-3">
                        <ul className="space-y-1 text-xs">
                            {reason && <li className="text-red-700 dark:text-red-400">{reason}</li>}
                            {warnings.map((w) => (
                                <li key={w} className="text-amber-700 dark:text-amber-400">Warning: {w}</li>
                            ))}
                        </ul>
                    </TableCell>
                </TableRow>
            )}
        </>
    )
}

const MX = 15
const SRV = 33

/** An SRV record's fields: given by the API, else read from data ("priority weight port target"). */
function srvFields(record: DNSRecords) {
    const [priority, weight, port, target] = (record?.data || "").split(/\s+/)
    return {
        priority: record.priority ?? Number(priority),
        weight: record.weight ?? Number(weight),
        port: record.port ?? Number(port),
        target: record.target ?? target,
    }
}

const CustomTableCell = ({ record }: { record: DNSRecords }) => {
    const srv = record?.type === SRV ? srvFields(record) : null
    const value = record?.type === MX ? record?.data.split(" ")[1] : srv ? srv.target : record?.data
    return (
        <>
            <TableCell className="pl-5">
                <Pill>{dnsRecordsValue[record?.type]}</Pill>
            </TableCell>
            <TableCell className="font-mono text-sm">{record?.name}</TableCell>
            <TableCell>
                <div className="flex items-center gap-1">
                    <code className="max-w-[420px] break-all whitespace-pre-wrap font-mono text-sm">{value}</code>
                    <CopyToClipboard text={value} />
                </div>
                {srv && (
                    <div className="mt-1 text-xs text-muted-foreground">
                        Port <span className="font-mono">{srv.port}</span> · Weight <span className="font-mono">{srv.weight}</span> · as one
                        value: <span className="font-mono">{record.data}</span>
                    </div>
                )}
            </TableCell>
            <TableCell className="text-sm text-muted-foreground">{record?.ttl}</TableCell>
            <TableCell className="text-sm text-muted-foreground">{record?.type === MX ? record?.data.split(" ")[0] : srv ? srv.priority : "-"}</TableCell>
            <TableCell className="pr-5">
                <Pill tone={record.status ? "green" : "amber"}>{record.status ? "Verified" : "Not verified"}</Pill>
                {record.optional && <span className="ml-2 text-xs text-muted-foreground">Optional</span>}
            </TableCell>
        </>
    )
}
