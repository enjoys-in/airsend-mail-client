"use client"

import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EmptyState, Pill, Section } from "@/components/h-panel/kit"
import { UsageBar } from "./MailboxesTable"
import { bytes, fmt, fraction, type PlanStorage } from "./types"

/**
 * Storage per plan: each plan's default size per mailbox, the tenants and mailboxes on it (and how many mailboxes were
 * given a size of their own), and the storage they use of what they are given. Sizes follow the mailbox's own plan.
 */
export function StorageByPlan({ rows, scoped }: { rows: PlanStorage[]; scoped: boolean }) {
  const total = rows.reduce(
    (t, r) => ({
      tenants: t.tenants + (Number(r.tenants) || 0),
      mailboxes: t.mailboxes + (Number(r.mailboxes) || 0),
      custom: t.custom + (Number(r.custom_mailboxes) || 0),
      used: t.used + (Number(r.used) || 0),
      allocated: t.allocated + (Number(r.allocated) || 0),
    }),
    { tenants: 0, mailboxes: 0, custom: 0, used: 0, allocated: 0 },
  )
  return (
    <Section
      flush
      title="Storage by plan"
      description={`The size each plan gives a mailbox by default, ${scoped ? "this tenant's" : "the"} tenants and mailboxes on it, the mailboxes given a size of their own, and the storage used of what is allocated, now.`}
    >
      {rows.length === 0 ? (
        <EmptyState title="No mailboxes yet" />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Plan</TableHead>
                <TableHead className="text-right">Default per mailbox</TableHead>
                <TableHead className="text-right">Tenants</TableHead>
                <TableHead className="text-right">Mailboxes</TableHead>
                <TableHead className="text-right">Custom size</TableHead>
                <TableHead className="min-w-[180px] pr-5">Used / allocated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.plan}>
                  <TableCell className="pl-5"><Pill tone={r.plan === "free" ? "neutral" : "violet"}>{r.plan}</Pill></TableCell>
                  <TableCell className="text-right tabular-nums">{r.default_mailbox_size ? bytes(r.default_mailbox_size) : "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt(r.tenants)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt(r.mailboxes)}</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">{fmt(r.custom_mailboxes)}</TableCell>
                  <TableCell className="pr-5">
                    <UsageBar used={Number(r.used) || 0} total={Number(r.allocated) || 0} warn={fraction(r.used, r.allocated) >= 0.9} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            {rows.length > 1 && (
              <TableFooter>
                <TableRow>
                  <TableCell className="pl-5 font-medium">All plans</TableCell>
                  <TableCell />
                  <TableCell className="text-right tabular-nums">{fmt(total.tenants)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt(total.mailboxes)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt(total.custom)}</TableCell>
                  <TableCell className="pr-5">
                    <UsageBar used={total.used} total={total.allocated} warn={fraction(total.used, total.allocated) >= 0.9} />
                  </TableCell>
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </div>
      )}
    </Section>
  )
}
