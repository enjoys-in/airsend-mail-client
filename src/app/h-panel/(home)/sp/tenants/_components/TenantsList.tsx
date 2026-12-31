"use client"

import axios from "axios"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Ban, Building2, ChevronLeft, ChevronRight, Lock, PauseCircle, Plus, Search, Users } from "lucide-react"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"
import { useDebounce } from "@/hooks/use-debounce"
import { EmptyState, Initials, PageHeader, PageShell, Pill, RowsSkeleton, Section, Stat, StatGrid } from "@/components/h-panel/kit"
import { STATUS_TONE, errorMessage, lastActiveLabel, type TenantsPage } from "./types"

const ALL = "all"

/**
 * h-panel /sp/tenants, super admin only: every tenant (an h-panel admin: signs in with Google or an email code), with
 * its plan, status and how many domains and mailboxes it has. A row opens the tenant (TenantDetail).
 */
export function TenantsList() {
  const { toast } = useToast()
  const router = useRouter()
  const [search, setSearch] = useState("")
  const q = useDebounce(search.trim(), 350)
  const [status, setStatus] = useState(ALL)
  const [page, setPage] = useState(1)
  const key = `${q}\n${status}\n${page}`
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
                  <TableHead className="pl-5">Tenant</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Domains</TableHead>
                  <TableHead>Mailboxes</TableHead>
                  <TableHead>Last active</TableHead>
                  <TableHead className="pr-5">Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={loading ? "opacity-60" : undefined}>
                {onPage.map((tenant) => (
                  <TableRow key={tenant.id} className="cursor-pointer" onClick={() => router.push(`/h-panel/sp/tenants/${tenant.id}`)}>
                    <TableCell className="pl-5">
                      <Link href={`/h-panel/sp/tenants/${tenant.id}`} className="flex items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
                        <Initials text={tenant.name || tenant.email} />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{tenant.name || tenant.email}</div>
                          {tenant.name && <div className="truncate text-xs text-muted-foreground">{tenant.email}</div>}
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Pill tone={STATUS_TONE[tenant.status] ?? "neutral"}>{tenant.status.toLowerCase()}</Pill>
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
                    <TableCell className="pr-5 text-sm text-muted-foreground">{new Date(tenant.created_at).toLocaleDateString()}</TableCell>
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
