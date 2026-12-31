"use client"

import axios from "axios"
import { useRouter } from "next/navigation"
import { Ban, Building2, Copy, Eraser, KeyRound, Lock, MoreHorizontal, Pencil, PlayCircle, Plus, PauseCircle, Trash2, TriangleAlert } from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"
import { EmptyState, Initials, PageHeader, PageShell, Pill, RowsSkeleton, Section, Stat, StatGrid } from "@/components/h-panel/kit"
import {
  STATUS_TONE, daysSince, errorMessage, formatBytes, lastActiveLabel,
  type TenantDetailData, type TenantDomain, type TenantMailbox, type TenantOrg, type TenantStatus,
} from "./types"

const EMPTY_ORG_FORM = { name: "", title: "", phone: "", address: "", report_email: "" }

/** One confirmation for every change: optional reason, optional "type this to confirm". */
interface Confirm {
  title: string
  description: string
  action: string
  danger?: boolean
  /** Asks for a reason, shown to the tenant when they try to sign in. */
  reason?: boolean
  /** Must be typed exactly (case ignored) before the action runs. */
  typeToConfirm?: string
  run: (reason: string) => Promise<unknown>
}

/** A request that answers { success, message }: throws its message when it failed. */
async function call(request: Promise<{ data: { success: boolean; message: string; result?: any } }>) {
  const { data } = await request
  if (!data.success) throw new Error(data.message)
  return data
}

function randomPassword(): string {
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  return btoa(String.fromCharCode(...Array.from(bytes))).replace(/[+/=]/g, "").slice(0, 14)
}

/**
 * h-panel /sp/tenants/[id], super admin only: one tenant with its domains, mailboxes and organizations, and every
 * change the super admin can make. What a suspension does (mail refused, sign-ins refused, sessions ended) is done by
 * the API (TenantSuspension.ts); this page only asks and shows.
 */
export function TenantDetail({ id }: { id: string }) {
  const { toast } = useToast()
  const router = useRouter()
  const [data, setData] = useState<TenantDetailData | null>(null)
  const [failed, setFailed] = useState("")
  const [forbidden, setForbidden] = useState(false)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [reason, setReason] = useState("")
  const [typed, setTyped] = useState("")
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [edit, setEdit] = useState({ name: "", plan: "" })
  const [adding, setAdding] = useState(false)
  const [mailbox, setMailbox] = useState({ local: "", domain: "", name: "", password: "" })
  const [shownPassword, setShownPassword] = useState<{ email: string; password: string } | null>(null)
  const [editingOrg, setEditingOrg] = useState<TenantOrg | null>(null)
  const [orgForm, setOrgForm] = useState(EMPTY_ORG_FORM)

  const load = useCallback(async () => {
    try {
      const { result } = await call(API.superTenant(id))
      setData(result as TenantDetailData)
      setFailed("")
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 403) setForbidden(true)
      else setFailed(errorMessage(error, "Could not load the tenant"))
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const ask = (next: Confirm) => {
    setReason("")
    setTyped("")
    setConfirm(next)
  }

  const runConfirm = async () => {
    if (!confirm) return
    setBusy(true)
    try {
      await confirm.run(reason.trim())
      setConfirm(null)
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "That did not work") })
    } finally {
      setBusy(false)
    }
  }

  /** Runs a change, says so, and reloads the tenant. */
  const change = async (request: Promise<any>, done: string) => {
    const body = await call(request)
    toast({ title: done })
    await load()
    return body
  }

  if (forbidden) {
    return (
      <PageShell>
        <PageHeader title="Tenant" back={{ href: "/h-panel/sp/tenants", label: "Tenants" }} />
        <Section flush><EmptyState icon={Lock} title="Super admin only" /></Section>
      </PageShell>
    )
  }
  if (failed) {
    return (
      <PageShell>
        <PageHeader title="Tenant" back={{ href: "/h-panel/sp/tenants", label: "Tenants" }} />
        <Section flush><EmptyState title="Could not load the tenant" description={failed} /></Section>
      </PageShell>
    )
  }
  if (!data) {
    return (
      <PageShell>
        <PageHeader title="Tenant" back={{ href: "/h-panel/sp/tenants", label: "Tenants" }} />
        <Section><RowsSkeleton rows={6} /></Section>
      </PageShell>
    )
  }

  const { tenant, domains, mailboxes, orgs, plans } = data
  // The tenant's last use, as the cleanup counts it: its own, or its latest mailbox's (shared ones do not count)
  const lastActive = [tenant.last_active_at, ...mailboxes.filter((m) => String(m.type ?? "").toUpperCase() !== "SHARED").map((m) => m.last_active_at)]
    .filter((d): d is string => !!d)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] ?? null
  const idleDays = daysSince(lastActive)
  const purgeOn = tenant.inactivity_warned_at && lastActive
    ? new Date(Math.max(new Date(lastActive).getTime() + data.inactivity.purge_days * 86_400_000, new Date(tenant.inactivity_warned_at).getTime() + 15 * 86_400_000))
    : null
  const blocked = tenant.status !== "ACTIVE"
  const openDomains = domains.filter((d) => d.status === "VERIFIED" || d.status === "PENDING" || d.status === "NOT STARTED")

  const setStatus = (status: TenantStatus) => {
    const what = status === "ACTIVE" ? "Reactivate" : status === "SUSPENDED" ? "Suspend" : "Ban"
    ask({
      title: `${what} ${tenant.email}?`,
      description: status === "ACTIVE"
        ? "Their domains go back to the status they had and accept mail again. They and their mailboxes can sign in again. Domains you suspended on their own stay suspended."
        : `All ${domains.length} of their domains stop accepting and sending mail, as if removed. They and their ${mailboxes.length} mailboxes are signed out and cannot sign in; they are told to contact support. Nothing is deleted.`,
      action: what,
      danger: status !== "ACTIVE",
      reason: status !== "ACTIVE",
      run: (why) => change(API.superSetTenantStatus(tenant.id, status, why || undefined), `${tenant.email}: ${status.toLowerCase()}`),
    })
  }

  // The inactivity cleanup now, whatever the dates: every mailbox with its mail and IMAP data; the tenant stays
  const runCleanup = () =>
    ask({
      title: `Run the inactivity cleanup for ${tenant.email}?`,
      description: `This deletes all ${mailboxes.length} mailboxes of the tenant with all their mail and their IMAP data, as the cleanup does after ${data.inactivity.purge_days} days without use. The tenant, its domains and organizations stay, so it can sign in and start again. It cannot be undone.`,
      action: "Run cleanup",
      danger: true,
      typeToConfirm: tenant.email,
      run: async () => {
        const body = await call(API.superRunTenantCleanup(tenant.id, tenant.email))
        toast({ title: body.message })
        await load()
      },
    })

  const deleteTenant = () =>
    ask({
      title: `Delete ${tenant.email}?`,
      description: `This deletes everything of the tenant: its ${domains.length} domains, its ${mailboxes.length} mailboxes with all their mail, attachments and IMAP data, its ${orgs.length} organizations, and the account itself. It cannot be undone. To keep them out without deleting anything, ban them instead.`,
      action: "Delete tenant",
      danger: true,
      typeToConfirm: tenant.email,
      run: async () => {
        await call(API.superDeleteTenant(tenant.id, tenant.email))
        toast({ title: `${tenant.email} deleted` })
        router.push("/h-panel/sp/tenants")
      },
    })

  const domainSuspend = (d: TenantDomain, suspended: boolean) =>
    ask({
      title: `${suspended ? "Suspend" : "Reactivate"} ${d.domain_name}?`,
      description: suspended
        ? `It stops accepting and sending mail, and its ${d.mailboxes} mailboxes are signed out and cannot sign in. The rest of the tenant keeps working.`
        : "It goes back to the status it had and accepts mail again; its mailboxes can sign in again.",
      action: suspended ? "Suspend domain" : "Reactivate domain",
      danger: suspended,
      run: () => change(API.superSetDomainSuspended(d.id, suspended), `${d.domain_name} ${suspended ? "suspended" : "reactivated"}`),
    })

  const domainDelete = (d: TenantDomain) =>
    ask({
      title: `Delete ${d.domain_name}?`,
      description: `This deletes the domain and its ${d.mailboxes} mailboxes with all their mail. It cannot be undone.`,
      action: "Delete domain",
      danger: true,
      typeToConfirm: d.domain_name,
      run: () => change(API.superDeleteDomain(d.id, d.domain_name), `${d.domain_name} deleted`),
    })

  const mailboxStatus = (m: TenantMailbox, status: string) =>
    ask({
      title: `${status === "ACTIVE" ? "Activate" : status === "BANNED" ? "Ban" : "Suspend"} ${m.email}?`,
      description: status === "ACTIVE"
        ? "The mailbox can sign in and receive mail again (unless its domain is suspended)."
        : "The mailbox is signed out everywhere, cannot sign in, and stops receiving mail.",
      action: status === "ACTIVE" ? "Activate" : status === "BANNED" ? "Ban" : "Suspend",
      danger: status !== "ACTIVE",
      run: () => change(API.superSetMailboxStatus(m.email, status), `${m.email}: ${status.toLowerCase()}`),
    })

  const mailboxPassword = (m: TenantMailbox) =>
    ask({
      title: `Reset the password of ${m.email}?`,
      description: "A new random password replaces the current one. It is shown to you once.",
      action: "Reset password",
      run: async () => {
        const body = await call(API.superResetMailboxPassword(m.email))
        setShownPassword({ email: m.email, password: body.result.password })
      },
    })

  const mailboxDelete = (m: TenantMailbox) =>
    ask({
      title: `Delete ${m.email}?`,
      description: "This deletes the mailbox and all its mail. It cannot be undone.",
      action: "Delete mailbox",
      danger: true,
      typeToConfirm: m.email,
      run: () => change(API.superDeleteMailbox(m.email), `${m.email} deleted`),
    })

  const openOrgEdit = (o: TenantOrg) => {
    setOrgForm({ name: o.name ?? "", title: o.title ?? "", phone: o.phone ?? "", address: o.address ?? "", report_email: o.report_email ?? "" })
    setEditingOrg(o)
  }

  const orgDelete = (o: TenantOrg) =>
    ask({
      title: `Delete ${o.name}?`,
      description: `The organization, its roles and its members' org access are deleted. Its ${o.domains} domains and their mailboxes stay, without an organization.`,
      action: "Delete organization",
      danger: true,
      typeToConfirm: o.name,
      run: () => change(API.superDeleteOrg(o.id, o.name), `${o.name} deleted`),
    })

  const saveOrg = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!editingOrg) return
    setBusy(true)
    try {
      await change(API.superUpdateOrg(editingOrg.id, {
        name: orgForm.name.trim(), title: orgForm.title.trim(), phone: orgForm.phone.trim(),
        address: orgForm.address.trim(), report_email: orgForm.report_email.trim(),
      }), `${orgForm.name.trim()} updated`)
      setEditingOrg(null)
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not update the organization") })
    } finally {
      setBusy(false)
    }
  }

  const saveEdit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      await change(API.superUpdateTenant(tenant.id, {
        name: edit.name.trim() && edit.name.trim() !== tenant.name ? edit.name.trim() : undefined,
        plan: edit.plan !== tenant.plan ? edit.plan : undefined,
      }), "Tenant updated")
      setEditing(false)
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not update the tenant") })
    } finally {
      setBusy(false)
    }
  }

  const addMailbox = async (event: React.FormEvent) => {
    event.preventDefault()
    const domain = domains.find((d) => d.id === mailbox.domain)
    if (!domain) return
    setBusy(true)
    try {
      const email = `${mailbox.local.trim().toLowerCase()}@${domain.domain_name}`
      await change(API.superCreateMailbox(tenant.id, {
        email, name: mailbox.name.trim() || mailbox.local.trim(), password: mailbox.password, domain_name_id: domain.id,
      }), `${email} created`)
      setAdding(false)
      setShownPassword({ email, password: mailbox.password })
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not create the mailbox") })
    } finally {
      setBusy(false)
    }
  }

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text).catch(() => undefined)
    toast({ title: "Copied" })
  }

  return (
    <PageShell>
      <PageHeader
        back={{ href: "/h-panel/sp/tenants", label: "Tenants" }}
        title={
          <span className="flex items-center gap-3">
            <Initials text={tenant.name || tenant.email} />
            <span className="min-w-0 truncate">{tenant.name || tenant.email}</span>
            <Pill tone={STATUS_TONE[tenant.status] ?? "neutral"}>{tenant.status.toLowerCase()}</Pill>
          </span>
        }
        description={`${tenant.email} · ${tenant.plan} plan · joined ${new Date(tenant.created_at).toLocaleDateString()} · last active ${lastActiveLabel(lastActive).toLowerCase()}`}
        actions={
          <>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { setEdit({ name: tenant.name ?? "", plan: tenant.plan }); setEditing(true) }}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
            {blocked ? (
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setStatus("ACTIVE")}>
                <PlayCircle className="h-3.5 w-3.5" /> Reactivate
              </Button>
            ) : (
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setStatus("SUSPENDED")}>
                <PauseCircle className="h-3.5 w-3.5" /> Suspend
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline" className="px-2" aria-label="More actions"><MoreHorizontal className="h-4 w-4" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {tenant.status !== "BANNED" && (
                  <DropdownMenuItem onClick={() => setStatus("BANNED")} className="text-red-600 focus:text-red-600">
                    <Ban className="mr-2 h-4 w-4" /> Ban tenant
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={runCleanup} disabled={mailboxes.length === 0} className="text-red-600 focus:text-red-600">
                  <Eraser className="mr-2 h-4 w-4" /> Run inactivity cleanup
                </DropdownMenuItem>
                <DropdownMenuItem onClick={deleteTenant} className="text-red-600 focus:text-red-600">
                  <Trash2 className="mr-2 h-4 w-4" /> Delete tenant
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      {tenant.scheduled_action && tenant.scheduled_at && (
        <div className="mb-6 flex flex-wrap items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {tenant.scheduled_action === "delete" ? "Scheduled for deletion" : "Inactivity cleanup scheduled"} on {new Date(tenant.scheduled_at).toLocaleString()}
            </p>
            <p className="text-muted-foreground">
              {tenant.scheduled_action === "delete"
                ? "Everything of this tenant is deleted then: domains, mailboxes with their mail, organizations and the account."
                : "Its mailboxes, their mail and IMAP data are deleted then; the tenant and its domains stay."}
              {tenant.scheduled_by ? ` Scheduled by ${tenant.scheduled_by}.` : ""}
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                await call(API.superBulkTenants({ ids: [tenant.id], action: "unschedule" }))
                toast({ title: "Scheduled action cancelled" })
                await load()
              } catch (error) {
                toast({ variant: "destructive", title: errorMessage(error, "Could not cancel it") })
              }
            }}
          >
            Cancel
          </Button>
        </div>
      )}

      {tenant.inactivity_warned_at && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-medium">Inactive for {idleDays} days: warned on {new Date(tenant.inactivity_warned_at).toLocaleDateString()}</p>
            <p className="text-muted-foreground">
              Unless the tenant or one of its mailboxes is used first, its mailboxes and their mail are deleted
              {purgeOn ? ` on or after ${purgeOn.toLocaleDateString()}` : " soon"}.
            </p>
          </div>
        </div>
      )}

      {blocked && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-medium">
              {tenant.status === "BANNED" ? "Banned" : "Suspended"}
              {tenant.status_changed_at ? ` on ${new Date(tenant.status_changed_at).toLocaleString()}` : ""}
            </p>
            <p className="text-muted-foreground">
              {tenant.status_reason ? `Reason: ${tenant.status_reason}. ` : ""}
              Their domains accept no mail and they cannot sign in; they are told to contact support.
            </p>
          </div>
        </div>
      )}

      <StatGrid className="mb-6 lg:grid-cols-3">
        <Stat label="Domains" value={domains.length} icon={Building2} />
        <Stat label="Mailboxes" value={mailboxes.length} />
        <Stat label="Organizations" value={orgs.length} />
      </StatGrid>

      <Tabs defaultValue="domains">
        <TabsList>
          <TabsTrigger value="domains">Domains</TabsTrigger>
          <TabsTrigger value="mailboxes">Mailboxes</TabsTrigger>
          <TabsTrigger value="orgs">Organizations</TabsTrigger>
        </TabsList>

        <TabsContent value="domains">
          <Section flush>
            {domains.length === 0 ? (
              <EmptyState icon={Building2} title="No domains" description="The tenant adds domains from their own h-panel." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5">Domain</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Mailboxes</TableHead>
                    <TableHead>Organization</TableHead>
                    <TableHead>Added</TableHead>
                    <TableHead className="w-12 pr-5" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {domains.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="pl-5 text-sm font-medium">{d.domain_name}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <Pill tone={STATUS_TONE[d.status] ?? "neutral"}>{d.status.toLowerCase()}</Pill>
                          {d.status === "SUSPENDED" && (
                            <span className="text-xs text-muted-foreground">{d.suspended_by === "tenant" ? "with the tenant" : "on its own"}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm tabular-nums text-muted-foreground">{d.mailboxes}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{d.org_name ?? "None"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{new Date(d.created_at).toLocaleDateString()}</TableCell>
                      <TableCell className="pr-5">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-7 px-2" aria-label={`Actions for ${d.domain_name}`}><MoreHorizontal className="h-4 w-4" /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {d.status === "SUSPENDED" ? (
                              <DropdownMenuItem onClick={() => domainSuspend(d, false)} disabled={blocked}>
                                <PlayCircle className="mr-2 h-4 w-4" /> Reactivate domain
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onClick={() => domainSuspend(d, true)}>
                                <PauseCircle className="mr-2 h-4 w-4" /> Suspend domain
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => domainDelete(d)} className="text-red-600 focus:text-red-600">
                              <Trash2 className="mr-2 h-4 w-4" /> Delete domain
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Section>
        </TabsContent>

        <TabsContent value="mailboxes">
          <Section
            flush
            actions={
              <Button
                size="sm"
                className="gap-1.5"
                disabled={blocked || openDomains.length === 0}
                title={blocked ? "Reactivate the tenant first" : openDomains.length === 0 ? "The tenant has no domain to add a mailbox to" : undefined}
                onClick={() => { setMailbox({ local: "", domain: openDomains[0]?.id ?? "", name: "", password: randomPassword() }); setAdding(true) }}
              >
                <Plus className="h-4 w-4" /> Add mailbox
              </Button>
            }
            title="Mailboxes"
          >
            {mailboxes.length === 0 ? (
              <EmptyState title="No mailboxes" />
            ) : (
              <div className="max-h-[calc(100vh-26rem)] min-h-[200px] overflow-auto">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-card">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-5">Mailbox</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Used</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Last active</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead className="w-12 pr-5" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mailboxes.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="pl-5">
                          <div className="truncate text-sm font-medium">{m.email}</div>
                          {m.name && <div className="truncate text-xs text-muted-foreground">{m.name}</div>}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Pill tone={STATUS_TONE[m.status] ?? "neutral"}>{m.status.toLowerCase()}</Pill>
                            {m.domain_status === "SUSPENDED" && <span className="text-xs text-muted-foreground">domain suspended</span>}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm tabular-nums text-muted-foreground">{formatBytes(m.usage)} / {formatBytes(m.mailbox_size)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{(m.type || "user").toLowerCase()}</TableCell>
                        <TableCell className="text-sm text-muted-foreground" title={m.last_active_at ? new Date(m.last_active_at).toLocaleString() : undefined}>
                          {String(m.type ?? "").toUpperCase() === "SHARED" ? "Shared" : lastActiveLabel(m.last_active_at)}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{new Date(m.created_at).toLocaleDateString()}</TableCell>
                        <TableCell className="pr-5">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-7 px-2" aria-label={`Actions for ${m.email}`}><MoreHorizontal className="h-4 w-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {m.status !== "ACTIVE" ? (
                                <DropdownMenuItem onClick={() => mailboxStatus(m, "ACTIVE")}><PlayCircle className="mr-2 h-4 w-4" /> Activate</DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem onClick={() => mailboxStatus(m, "SUSPENDED")}><PauseCircle className="mr-2 h-4 w-4" /> Suspend</DropdownMenuItem>
                              )}
                              {m.status !== "BANNED" && (
                                <DropdownMenuItem onClick={() => mailboxStatus(m, "BANNED")}><Ban className="mr-2 h-4 w-4" /> Ban</DropdownMenuItem>
                              )}
                              <DropdownMenuItem onClick={() => mailboxPassword(m)}><KeyRound className="mr-2 h-4 w-4" /> Reset password</DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => mailboxDelete(m)} className="text-red-600 focus:text-red-600">
                                <Trash2 className="mr-2 h-4 w-4" /> Delete mailbox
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
          </Section>
        </TabsContent>

        <TabsContent value="orgs">
          <Section flush>
            {orgs.length === 0 ? (
              <EmptyState title="No organizations" description="The tenant creates organizations from their own h-panel." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5">Organization</TableHead>
                    <TableHead>Domains</TableHead>
                    <TableHead>Report email</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="w-12 pr-5" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orgs.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="pl-5">
                        <div className="text-sm font-medium">{o.name}</div>
                        {o.title && <div className="text-xs text-muted-foreground">{o.title}</div>}
                      </TableCell>
                      <TableCell className="text-sm tabular-nums text-muted-foreground">{o.domains}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{o.report_email || "None"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{new Date(o.created_at).toLocaleDateString()}</TableCell>
                      <TableCell className="pr-5">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-7 px-2" aria-label={`Actions for ${o.name}`}><MoreHorizontal className="h-4 w-4" /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openOrgEdit(o)}><Pencil className="mr-2 h-4 w-4" /> Edit organization</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => orgDelete(o)} className="text-red-600 focus:text-red-600">
                              <Trash2 className="mr-2 h-4 w-4" /> Delete organization
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Section>
        </TabsContent>
      </Tabs>

      <Dialog open={editingOrg !== null} onOpenChange={(open) => !open && !busy && setEditingOrg(null)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={saveOrg} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Edit {editingOrg?.name}</DialogTitle>
              <DialogDescription>Changes show for the tenant and its members at once. Its logo and domains stay as the tenant set them.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="org-name">Name</Label>
              <Input id="org-name" required maxLength={255} value={orgForm.name} onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="org-title">Title</Label>
              <Input id="org-title" maxLength={255} value={orgForm.title} onChange={(e) => setOrgForm({ ...orgForm, title: e.target.value })} placeholder="Optional" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="org-phone">Phone</Label>
                <Input id="org-phone" maxLength={255} value={orgForm.phone} onChange={(e) => setOrgForm({ ...orgForm, phone: e.target.value })} placeholder="Optional" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="org-report">Report email</Label>
                <Input id="org-report" type="email" maxLength={255} value={orgForm.report_email} onChange={(e) => setOrgForm({ ...orgForm, report_email: e.target.value })} placeholder="Optional" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="org-address">Address</Label>
              <Textarea id="org-address" maxLength={1000} value={orgForm.address} onChange={(e) => setOrgForm({ ...orgForm, address: e.target.value })} placeholder="Optional" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setEditingOrg(null)}>Cancel</Button>
              <Button type="submit" disabled={busy || !orgForm.name.trim()}>Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Every change asks first */}
      <Dialog open={confirm !== null} onOpenChange={(open) => !open && !busy && setConfirm(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{confirm?.title}</DialogTitle>
            <DialogDescription>{confirm?.description}</DialogDescription>
          </DialogHeader>
          {confirm?.reason && (
            <div className="space-y-2">
              <Label htmlFor="status-reason">Reason (shown to them)</Label>
              <Textarea id="status-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="For example: unpaid invoice, spam reports" />
            </div>
          )}
          {confirm?.typeToConfirm && (
            <div className="space-y-2">
              <Label htmlFor="type-confirm">Type <span className="font-mono">{confirm.typeToConfirm}</span> to confirm</Label>
              <Input id="type-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setConfirm(null)}>Cancel</Button>
            <Button
              disabled={busy || (!!confirm?.typeToConfirm && typed.trim().toLowerCase() !== confirm.typeToConfirm.toLowerCase())}
              className={confirm?.danger ? "bg-red-600 text-white hover:bg-red-700" : undefined}
              onClick={() => void runConfirm()}
            >
              {confirm?.action}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={saveEdit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Edit {tenant.email}</DialogTitle>
              <DialogDescription>A new plan applies to the tenant and the mailboxes that follow its plan.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="edit-name">Name</Label>
              <Input id="edit-name" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Plan</Label>
              <Select value={edit.plan} onValueChange={(plan) => setEdit({ ...edit, plan })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{plans.map((plan) => <SelectItem key={plan} value={plan}>{plan}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={addMailbox} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Add a mailbox for {tenant.email}</DialogTitle>
              <DialogDescription>Added as the tenant would add it: their plan and limits apply.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="mb-local">Address</Label>
              <div className="flex items-center gap-2">
                <Input id="mb-local" required value={mailbox.local} onChange={(e) => setMailbox({ ...mailbox, local: e.target.value })} placeholder="name" />
                <span className="text-sm text-muted-foreground">@</span>
                <Select value={mailbox.domain} onValueChange={(domain) => setMailbox({ ...mailbox, domain })}>
                  <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
                  <SelectContent>{openDomains.map((d) => <SelectItem key={d.id} value={d.id}>{d.domain_name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="mb-name">Name</Label>
              <Input id="mb-name" value={mailbox.name} onChange={(e) => setMailbox({ ...mailbox, name: e.target.value })} placeholder="Optional" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mb-password">Password</Label>
              <div className="flex gap-2">
                <Input id="mb-password" required minLength={8} value={mailbox.password} onChange={(e) => setMailbox({ ...mailbox, password: e.target.value })} className="font-mono" />
                <Button type="button" variant="outline" onClick={() => setMailbox({ ...mailbox, password: randomPassword() })}>New</Button>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAdding(false)}>Cancel</Button>
              <Button type="submit" disabled={busy || !mailbox.local.trim() || !mailbox.domain || mailbox.password.length < 8}>Add mailbox</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={shownPassword !== null} onOpenChange={(open) => !open && setShownPassword(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Password for {shownPassword?.email}</DialogTitle>
            <DialogDescription>Copy it now: it is not shown again.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <Input readOnly value={shownPassword?.password ?? ""} className="font-mono" onFocus={(e) => e.target.select()} />
            <Button variant="outline" className="gap-1.5" onClick={() => shownPassword && void copy(shownPassword.password)}>
              <Copy className="h-4 w-4" /> Copy
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setShownPassword(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}
