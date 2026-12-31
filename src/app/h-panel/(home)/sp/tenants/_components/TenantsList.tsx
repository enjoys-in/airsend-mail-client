"use client"

import axios from "axios"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Ban, Building2, CalendarClock, CalendarX, ChevronLeft, ChevronRight, Eraser, ExternalLink, Lock, MoreHorizontal, PauseCircle, PlayCircle, Plus, Search, Trash2, Users, X } from "lucide-react"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"
import { useDebounce } from "@/hooks/use-debounce"
import { EmptyState, Initials, PageHeader, PageShell, Pill, RowsSkeleton, Section, Stat, StatGrid } from "@/components/h-panel/kit"
import { STATUS_TONE, errorMessage, lastActiveLabel, type TenantsPage } from "./types"

const ALL = "all"

type BulkAction = "suspend" | "ban" | "activate" | "cleanup" | "delete" | "schedule" | "unschedule"

/** What each action says in the confirmation, and whether it asks for a reason or a typed confirmation. */
const BULK: Record<BulkAction, { verb: string; danger: boolean; reason?: boolean; typed?: boolean; explain: string }> = {
  suspend: { verb: "Suspend", danger: true, reason: true, explain: "Their domains stop accepting and sending mail, and they and their mailboxes are signed out and cannot sign in; they are told to contact support. Nothing is deleted." },
  ban: { verb: "Ban", danger: true, reason: true, explain: "As a suspension, shown to them as a ban. Nothing is deleted." },
  activate: { verb: "Reactivate", danger: false, explain: "Their domains go back to the status they had and accept mail again; they and their mailboxes can sign in again." },
  cleanup: { verb: "Run inactivity cleanup for", danger: true, typed: true, explain: "Every mailbox of each tenant is deleted with all its mail and IMAP data. The tenants, their domains and organizations stay. It cannot be undone." },
  delete: { verb: "Delete", danger: true, typed: true, explain: "Everything of each tenant is deleted: domains, mailboxes with all their mail, attachments and IMAP data, organizations, and the account. It cannot be undone." },
  schedule: { verb: "Schedule for", danger: true, typed: true, explain: "The action runs by itself at the time you choose, exactly as if you ran it then. Until then you can cancel it from the table or the tenant’s page." },
  unschedule: { verb: "Cancel the scheduled action of", danger: false, explain: "The scheduled delete or cleanup will not run. Nothing else changes." },
}

/** A datetime-local value (local time, minutes) for a date. */
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)

/**
 * h-panel /sp/tenants, super admin only: every tenant (an h-panel admin: signs in with Google or an email code), with
 * its plan, status and how many domains and mailboxes it has. A row opens the tenant (TenantDetail); its ⋯ menu, or a
 * selection of rows, suspends, bans, reactivates, cleans up or deletes in one request (POST /super/tenants/bulk).
 */
export function TenantsList() {
  const { toast } = useToast()
  const router = useRouter()
  const [search, setSearch] = useState("")
  const q = useDebounce(search.trim(), 350)
  const [status, setStatus] = useState(ALL)
  const [page, setPage] = useState(1)
  // Bumped after a bulk action: the page is read again
  const [refresh, setRefresh] = useState(0)
  const key = `${q}\n${status}\n${page}\n${refresh}`
  // The selected tenants (this page); cleared on a new page, search or filter
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulk, setBulk] = useState<{ action: BulkAction; ids: string[]; label: string } | null>(null)
  const [bulkReason, setBulkReason] = useState("")
  const [bulkTyped, setBulkTyped] = useState("")
  const [bulkRunning, setBulkRunning] = useState(false)
  // Schedule…: what runs later, and when (a datetime-local value)
  const [schedAction, setSchedAction] = useState<"delete" | "cleanup">("delete")
  const [schedAt, setSchedAt] = useState("")
  const [data, setData] = useState<TenantsPage | null>(null)
  const [answered, setAnswered] = useState<string | null>(null)
  const loading = answered !== key
  const [failed, setFailed] = useState("")
  const [forbidden, setForbidden] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ email: "", name: "", plan: "free" })
  const [saving, setSaving] = useState(false)

  // A new search or filter starts at its first page
  useEffect(() => setPage(1), [q, status])
  // A selection belongs to the page it was made on
  useEffect(() => setSelected(new Set()), [q, status, page])

  useEffect(() => {
    let cancelled = false
    API.superTenants({ q: q || undefined, status: status === ALL ? undefined : status, page })
      .then(({ data: body }) => {
        if (cancelled) return
        if (!body.success) throw new Error(body.message)
        setData(body.result as TenantsPage)
        setFailed("")
      })
      .catch((error) => {
        if (cancelled) return
        if (axios.isAxiosError(error) && error.response?.status === 403) setForbidden(true)
        else setFailed(errorMessage(error, "Could not load the tenants"))
      })
      .finally(() => !cancelled && setAnswered(key))
    return () => {
      cancelled = true
    }
  }, [q, status, page, key])

  /** Opens the confirmation of an action on these tenants (a row's menu, or the selection). */
  const askBulk = (action: BulkAction, ids: string[], label: string) => {
    setBulkReason("")
    setBulkTyped("")
    setSchedAction("delete")
    setSchedAt(localInput(new Date(Date.now() + 7 * 86_400_000)))
    setBulk({ action, ids, label })
  }

  const runBulk = async () => {
    if (!bulk) return
    setBulkRunning(true)
    try {
      const { data: body } = await API.superBulkTenants({
        ids: bulk.ids,
        action: bulk.action,
        reason: BULK[bulk.action].reason ? bulkReason.trim() || undefined : undefined,
        confirm: BULK[bulk.action].typed ? bulkTyped.trim() : undefined,
        scheduled_action: bulk.action === "schedule" ? schedAction : undefined,
        at: bulk.action === "schedule" && schedAt ? new Date(schedAt).toISOString() : undefined,
      })
      if (!body.success) throw new Error(body.message)
      const results = (body.result?.results ?? []) as { email?: string; ok: boolean; error?: string }[]
      const failures = results.filter((r) => !r.ok)
      toast({
        variant: failures.length && failures.length === results.length ? "destructive" : "default",
        title: body.message,
        description: failures.length
          ? failures.slice(0, 3).map((f) => `${f.email ?? "A tenant"}: ${f.error}`).join(" · ") + (failures.length > 3 ? ` · and ${failures.length - 3} more` : "")
          : undefined,
      })
      setBulk(null)
      setSelected(new Set())
      setRefresh((n) => n + 1)
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "That did not work") })
    } finally {
      setBulkRunning(false)
    }
  }

  const create = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    try {
      const { data: body } = await API.superCreateTenant({ email: form.email.trim(), name: form.name.trim() || undefined, plan: form.plan })
      if (!body.success) throw new Error(body.message)
      toast({ title: `Tenant ${body.result.email} created`, description: "They sign in to the h-panel with Google or an email code." })
      setCreating(false)
      router.push(`/h-panel/sp/tenants/${body.result.id}`)
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not create the tenant") })
    } finally {
      setSaving(false)
    }
  }

  if (forbidden) {
    return (
      <PageShell>
        <PageHeader title="Tenants" />
        <Section flush>
          <EmptyState icon={Lock} title="Super admin only" description="Only the super admin can manage tenants." />
        </Section>
      </PageShell>
    )
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1
  const onPage = data?.tenants ?? []
  const allSelected = onPage.length > 0 && onPage.every((t) => selected.has(t.id))
  const someSelected = selected.size > 0 && !allSelected
  const toggleOne = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  const selectedIds = onPage.filter((t) => selected.has(t.id)).map((t) => t.id)
  // What to type: the action itself, or for a schedule the action it schedules ("delete 3")
  const bulkTypedNeeded = bulk ? `${bulk.action === "schedule" ? schedAction : bulk.action} ${bulk.ids.length}` : ""

  return (
    <PageShell>
      <PageHeader
        title="Tenants"
        description="Every h-panel admin with their domains and mailboxes. Suspend or ban a tenant to stop its mail and sign-ins, or open one to manage it."
        actions={
          <Button size="sm" className="gap-1.5" onClick={() => { setForm({ email: "", name: "", plan: "free" }); setCreating(true) }}>
            <Plus className="h-4 w-4" /> New tenant
          </Button>
        }
      />

      <StatGrid className="mb-6 lg:grid-cols-4">
        <Stat label={q || status !== ALL ? "Matching tenants" : "Tenants"} value={data?.total ?? 0} icon={Users} loading={loading && !data} />
        <Stat label="Domains (this page)" value={onPage.reduce((n, t) => n + t.domains, 0)} icon={Building2} loading={loading && !data} />
        <Stat label="Suspended (this page)" value={onPage.filter((t) => t.status === "SUSPENDED").length} icon={PauseCircle} loading={loading && !data} />
        <Stat label="Banned (this page)" value={onPage.filter((t) => t.status === "BANNED").length} icon={Ban} loading={loading && !data} />
      </StatGrid>

      <Section flush>
        <div className="flex flex-wrap items-center gap-3 border-b border-border/70 px-4 py-3">
          <div className="relative min-w-[240px] max-w-sm flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by email or name"
              className="h-9 pl-8 text-sm"
              aria-label="Search tenants"
            />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="h-9 w-[160px] text-sm" aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="SUSPENDED">Suspended</SelectItem>
              <SelectItem value="BANNED">Banned</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* The selection's actions: one request for all of them */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border/70 bg-muted/40 px-4 py-2 text-sm">
            <span className="font-medium tabular-nums">{selectedIds.length} selected</span>
            <span className="mx-1 h-4 w-px bg-border" />
            <Button size="sm" variant="ghost" className="h-7 gap-1.5" onClick={() => askBulk("suspend", selectedIds, `${selectedIds.length} tenants`)}>
              <PauseCircle className="h-3.5 w-3.5" /> Suspend
            </Button>
            <Button size="sm" variant="ghost" className="h-7 gap-1.5" onClick={() => askBulk("activate", selectedIds, `${selectedIds.length} tenants`)}>
              <PlayCircle className="h-3.5 w-3.5" /> Reactivate
            </Button>
            <Button size="sm" variant="ghost" className="h-7 gap-1.5" onClick={() => askBulk("ban", selectedIds, `${selectedIds.length} tenants`)}>
              <Ban className="h-3.5 w-3.5" /> Ban
            </Button>
            <Button size="sm" variant="ghost" className="h-7 gap-1.5 text-red-600 hover:text-red-600" onClick={() => askBulk("cleanup", selectedIds, `${selectedIds.length} tenants`)}>
              <Eraser className="h-3.5 w-3.5" /> Run cleanup
            </Button>
            <Button size="sm" variant="ghost" className="h-7 gap-1.5 text-red-600 hover:text-red-600" onClick={() => askBulk("delete", selectedIds, `${selectedIds.length} tenants`)}>
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </Button>
            <Button size="sm" variant="ghost" className="h-7 gap-1.5" onClick={() => askBulk("schedule", selectedIds, `${selectedIds.length} tenants`)}>
              <CalendarClock className="h-3.5 w-3.5" /> Schedule…
            </Button>
            {onPage.some((t) => selected.has(t.id) && t.scheduled_action) && (
              <Button size="sm" variant="ghost" className="h-7 gap-1.5" onClick={() => askBulk("unschedule", selectedIds, `${selectedIds.length} tenants`)}>
                <CalendarX className="h-3.5 w-3.5" /> Cancel schedule
              </Button>
            )}
            <Button size="sm" variant="ghost" className="ml-auto h-7 gap-1 text-muted-foreground" onClick={() => setSelected(new Set())}>
              <X className="h-3.5 w-3.5" /> Clear
            </Button>
          </div>
        )}

        {failed ? (
          <EmptyState title="Could not load the tenants" description={failed} />
        ) : loading && !data ? (
          <div className="p-4"><RowsSkeleton rows={6} /></div>
        ) : onPage.length === 0 ? (
          <EmptyState icon={Users} title={q || status !== ALL ? "No tenant matches" : "No tenants yet"} />
        ) : (
          <div className="max-h-[calc(100vh-24rem)] min-h-[200px] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-10 pl-5">
                    <Checkbox
                      checked={allSelected ? true : someSelected ? "indeterminate" : false}
                      onCheckedChange={(v) => setSelected(v === true ? new Set(onPage.map((t) => t.id)) : new Set())}
                      aria-label="Select every tenant on this page"
                    />
                  </TableHead>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Domains</TableHead>
                  <TableHead>Mailboxes</TableHead>
                  <TableHead>Last active</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="w-12 pr-5"><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={loading ? "opacity-60" : undefined}>
                {onPage.map((tenant) => (
                  <TableRow
                    key={tenant.id}
                    data-state={selected.has(tenant.id) ? "selected" : undefined}
                    className="cursor-pointer"
                    onClick={() => router.push(`/h-panel/sp/tenants/${tenant.id}`)}
                  >
                    <TableCell className="pl-5" onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selected.has(tenant.id)}
                        onCheckedChange={(v) => toggleOne(tenant.id, v === true)}
                        aria-label={`Select ${tenant.email}`}
                      />
                    </TableCell>
                    <TableCell>
                      <Link href={`/h-panel/sp/tenants/${tenant.id}`} className="flex items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
                        <Initials text={tenant.name || tenant.email} />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{tenant.name || tenant.email}</div>
                          {tenant.name && <div className="truncate text-xs text-muted-foreground">{tenant.email}</div>}
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <Pill tone={STATUS_TONE[tenant.status] ?? "neutral"}>{tenant.status.toLowerCase()}</Pill>
                        {tenant.scheduled_action && tenant.scheduled_at && (
                          <span title={`Scheduled by ${tenant.scheduled_by ?? "the super admin"} for ${new Date(tenant.scheduled_at).toLocaleString()}`}>
                            <Pill tone="red">{tenant.scheduled_action} on {new Date(tenant.scheduled_at).toLocaleDateString()}</Pill>
                          </span>
                        )}
                      </span>
                    </TableCell>
                    <TableCell><Pill tone={tenant.plan === "free" ? "neutral" : "violet"}>{tenant.plan}</Pill></TableCell>
                    <TableCell className="text-sm tabular-nums text-muted-foreground">{tenant.domains}</TableCell>
                    <TableCell className="text-sm tabular-nums text-muted-foreground">{tenant.mailboxes}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5" title={tenant.last_active_at ? new Date(tenant.last_active_at).toLocaleString() : undefined}>
                        {lastActiveLabel(tenant.last_active_at)}
                        {/* Where the inactivity cleanup stands: warned (30 days), or its mailboxes already deleted */}
                        {tenant.inactivity_warned_at && <Pill tone="amber">warned</Pill>}
                        {!tenant.inactivity_warned_at && tenant.inactivity_purged_at && tenant.mailboxes === 0 && <Pill>cleaned up</Pill>}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{new Date(tenant.created_at).toLocaleDateString()}</TableCell>
                    <TableCell className="pr-5" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-7 px-2" aria-label={`Actions for ${tenant.email}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => router.push(`/h-panel/sp/tenants/${tenant.id}`)}>
                            <ExternalLink className="mr-2 h-4 w-4" /> Open
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {tenant.status === "ACTIVE" ? (
                            <DropdownMenuItem onClick={() => askBulk("suspend", [tenant.id], tenant.email)}>
                              <PauseCircle className="mr-2 h-4 w-4" /> Suspend
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onClick={() => askBulk("activate", [tenant.id], tenant.email)}>
                              <PlayCircle className="mr-2 h-4 w-4" /> Reactivate
                            </DropdownMenuItem>
                          )}
                          {tenant.status !== "BANNED" && (
                            <DropdownMenuItem onClick={() => askBulk("ban", [tenant.id], tenant.email)}>
                              <Ban className="mr-2 h-4 w-4" /> Ban
                            </DropdownMenuItem>
                          )}
                          {tenant.scheduled_action ? (
                            <DropdownMenuItem onClick={() => askBulk("unschedule", [tenant.id], tenant.email)}>
                              <CalendarX className="mr-2 h-4 w-4" /> Cancel scheduled {tenant.scheduled_action}
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onClick={() => askBulk("schedule", [tenant.id], tenant.email)}>
                              <CalendarClock className="mr-2 h-4 w-4" /> Schedule delete or cleanup…
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            disabled={tenant.mailboxes === 0}
                            onClick={() => askBulk("cleanup", [tenant.id], tenant.email)}
                            className="text-red-600 focus:text-red-600"
                          >
                            <Eraser className="mr-2 h-4 w-4" /> Run inactivity cleanup
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => askBulk("delete", [tenant.id], tenant.email)} className="text-red-600 focus:text-red-600">
                            <Trash2 className="mr-2 h-4 w-4" /> Delete tenant
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {data && pages > 1 && (
          <div className="flex items-center justify-between border-t border-border/70 px-4 py-2 text-xs text-muted-foreground">
            <span>Page {data.page} of {pages}</span>
            <div className="flex gap-1">
              <Button variant="ghost" size="sm" className="h-7 px-2" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)} aria-label="Previous page">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" className="h-7 px-2" disabled={page >= pages || loading} onClick={() => setPage(page + 1)} aria-label="Next page">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Section>

      {/* One confirmation for a row's action and the selection's */}
      <Dialog open={bulk !== null} onOpenChange={(open) => !open && !bulkRunning && setBulk(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{bulk ? `${BULK[bulk.action].verb} ${bulk.label}?` : ""}</DialogTitle>
            <DialogDescription>{bulk ? BULK[bulk.action].explain : ""}</DialogDescription>
          </DialogHeader>
          {bulk && BULK[bulk.action].reason && (
            <div className="space-y-2">
              <Label htmlFor="bulk-reason">Reason (shown to them)</Label>
              <Textarea id="bulk-reason" value={bulkReason} onChange={(e) => setBulkReason(e.target.value)} maxLength={500} placeholder="For example: unpaid invoice, spam reports" />
            </div>
          )}
          {bulk?.action === "schedule" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>What runs</Label>
                <Select value={schedAction} onValueChange={(v) => setSchedAction(v as "delete" | "cleanup")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="delete">Delete the tenant</SelectItem>
                    <SelectItem value="cleanup">Run inactivity cleanup</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sched-at">When</Label>
                <Input id="sched-at" type="datetime-local" value={schedAt} min={localInput(new Date(Date.now() + 2 * 60_000))} onChange={(e) => setSchedAt(e.target.value)} />
              </div>
              <p className="text-xs text-muted-foreground sm:col-span-2">
                {schedAction === "delete" ? BULK.delete.explain : BULK.cleanup.explain}
              </p>
            </div>
          )}
          {bulk && BULK[bulk.action].typed && (
            <div className="space-y-2">
              <Label htmlFor="bulk-typed">Type <span className="font-mono">{bulkTypedNeeded}</span> to confirm</Label>
              <Input id="bulk-typed" value={bulkTyped} onChange={(e) => setBulkTyped(e.target.value)} autoComplete="off" />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={bulkRunning} onClick={() => setBulk(null)}>Cancel</Button>
            <Button
              disabled={bulkRunning || (!!bulk && !!BULK[bulk.action].typed && bulkTyped.trim().toLowerCase() !== bulkTypedNeeded) || (bulk?.action === "schedule" && !schedAt)}
              className={bulk && BULK[bulk.action].danger ? "bg-red-600 text-white hover:bg-red-700" : undefined}
              onClick={() => void runBulk()}
            >
              {bulkRunning ? "Working…" : bulk?.action === "schedule" ? "Schedule" : bulk?.action === "unschedule" ? "Cancel schedule" : bulk ? BULK[bulk.action].verb.replace(/ for$/, "") : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={create} className="space-y-4">
            <DialogHeader>
              <DialogTitle>New tenant</DialogTitle>
              <DialogDescription>They sign in to the h-panel with this email, by Google or an emailed code, and add their own domains.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="tenant-email">Email</Label>
              <Input id="tenant-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="owner@company.com" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tenant-name">Name</Label>
              <Input id="tenant-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Optional" />
            </div>
            <div className="space-y-2">
              <Label>Plan</Label>
              <Select value={form.plan} onValueChange={(plan) => setForm({ ...form, plan })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(data?.plans ?? ["free"]).map((plan) => <SelectItem key={plan} value={plan}>{plan}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreating(false)}>Cancel</Button>
              <Button type="submit" disabled={saving || !form.email.trim()}>Create tenant</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}
