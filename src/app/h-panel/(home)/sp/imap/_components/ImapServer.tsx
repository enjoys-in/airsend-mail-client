"use client"

import axios from "axios"
import { Hammer, Lock, RefreshCw, Search, ServerCog, TriangleAlert } from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"
import { EmptyState, PageHeader, PageShell, Pill, RowsSkeleton, Section, Stat, StatGrid } from "@/components/h-panel/kit"

/** What one reconcile changed (airsend-imap-server, connector.ReconcileReport). */
interface ReconcileReport {
  startedAt: string
  durationMs: number
  mailboxes: number
  messages: number
  mailboxesCreated: number
  mailboxesDeleted: number
  deleted: number
  moved: number
  reflagged: number
  loaded: number
  skipped: number
  failed: number
  error?: string
}

interface ImapAccount {
  email: string
  gluonId?: string
  loaded: boolean
  reconciling: boolean
  busy?: string
  lastReconcile?: ReconcileReport
}

interface ImapSettings {
  syncLimit: number
  reconcileMinutes: number
}

interface ServerStatus {
  settings: { set: ImapSettings; effective: ImapSettings; defaults: ImapSettings }
  accounts: ImapAccount[]
  resyncAll?: { startedAt: string; finishedAt?: string; total: number; done: number; failed: number }
}

interface Reply<T> {
  instance: string
  ok: boolean
  error?: string
  data?: T
}

interface CommandResult<T> {
  receivers: number
  replies: Reply<T>[]
  timedOut: boolean
}

function errorMessage(error: unknown, fallback: string): string {
  const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
  return message || (error instanceof Error ? error.message : fallback)
}

function ago(iso?: string): string {
  if (!iso) return "never"
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (seconds < 60) return `${seconds}s ago`
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h ago`
  return new Date(iso).toLocaleString()
}

/** "3 deleted, 1 moved" — only what changed. */
function changes(report: ReconcileReport): string {
  const parts = [
    [report.deleted, "deleted"], [report.moved, "moved"], [report.reflagged, "reflagged"], [report.loaded, "loaded"],
    [report.mailboxesCreated, "folders added"], [report.mailboxesDeleted, "folders removed"], [report.failed, "failed"],
  ].filter(([n]) => (n as number) > 0).map(([n, what]) => `${n} ${what}`)
  return parts.length ? parts.join(", ") : "in step"
}

/**
 * h-panel, super admin only: the IMAP server (airsend-imap-server). The database is the source of truth; IMAP is
 * reconciled with it every few minutes, at start, and when the web empties a folder. Here the super admin sees each
 * account's last reconcile, runs one now (Resync), rebuilds an account's IMAP copy from the database, and sets how
 * many messages IMAP shows and how often it reconciles. Nothing here changes mail in the database.
 */
export function ImapServer() {
  const { toast } = useToast()
  const [status, setStatus] = useState<ServerStatus | null>(null)
  const [replicas, setReplicas] = useState(0)
  const [replicaErrors, setReplicaErrors] = useState<string[]>([])
  // Each load asks for the next tick; loading until that tick is answered
  const [tick, setTick] = useState(0)
  const [answered, setAnswered] = useState(-1)
  const loading = answered !== tick
  const load = useCallback(() => setTick((t) => t + 1), [])
  const [forbidden, setForbidden] = useState(false)
  const [failed, setFailed] = useState("")
  const [search, setSearch] = useState("")
  // "<action>:<email>" while it runs
  const [running, setRunning] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)
  // What the super admin typed; until then the form shows what is set (blank = default)
  const [edited, setEdited] = useState<{ syncLimit: string; reconcileMinutes: string } | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    API.imapStatus()
      .then(({ data: body }) => {
        if (cancelled) return
        if (!body.success) throw new Error(body.message)
        const result = body.result as CommandResult<ServerStatus>
        const first = result.replies.find((r) => r.ok && r.data)
        setReplicas(result.receivers)
        setReplicaErrors(result.replies.filter((r) => !r.ok).map((r) => `${r.instance}: ${r.error}`))
        setStatus(first?.data ?? null)
        setFailed(first ? "" : result.replies[0]?.error || "The IMAP server did not answer")
      })
      .catch((error) => {
        if (cancelled) return
        if (axios.isAxiosError(error) && error.response?.status === 403) setForbidden(true)
        else setFailed(errorMessage(error, "Could not reach the IMAP server"))
      })
      .finally(() => !cancelled && setAnswered(tick))
    return () => {
      cancelled = true
    }
  }, [tick])

  // While a resync of every account runs, follow it.
  const resyncAllRunning = Boolean(status?.resyncAll && !status.resyncAll.finishedAt)
  useEffect(() => {
    if (!resyncAllRunning) return
    const timer = setInterval(load, 3000)
    return () => clearInterval(timer)
  }, [resyncAllRunning, load])

  const form = edited ?? (status && {
    syncLimit: status.settings.set.syncLimit ? String(status.settings.set.syncLimit) : "",
    reconcileMinutes: status.settings.set.reconcileMinutes ? String(status.settings.set.reconcileMinutes) : "",
  })
  const setForm = setEdited

  const act = useCallback(async (action: "resync" | "rebuild", email?: string) => {
    setRunning(`${action}:${email ?? "*"}`)
    try {
      const { data: body } = action === "rebuild" ? await API.imapRebuild(email!) : await API.imapResync(email)
      const result = body.result as CommandResult<ReconcileReport | { report?: ReconcileReport }> | null
      const reply = result?.replies.find((r) => r.ok)
      const report = (reply?.data && "report" in reply.data ? reply.data.report : reply?.data) as ReconcileReport | undefined
      toast({
        title: body.message,
        description: email && report && "deleted" in report ? `IMAP: ${changes(report)}` : undefined,
      })
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, `Could not ${action}`) })
    } finally {
      setRunning(null)
      load()
    }
  }, [toast, load])

  const saveSettings = async () => {
    if (!form) return
    const syncLimit = form.syncLimit.trim() === "" ? 0 : Number(form.syncLimit)
    const reconcileMinutes = form.reconcileMinutes.trim() === "" ? 0 : Number(form.reconcileMinutes)
    setSaving(true)
    try {
      const { data: body } = await API.setImapSettings({ syncLimit, reconcileMinutes })
      if (!body.success) throw new Error(body.message)
      toast({ title: body.message })
      setEdited(null)
      load()
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not save the settings") })
    } finally {
      setSaving(false)
    }
  }

  const accounts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (status?.accounts ?? []).filter((a) => !q || a.email.toLowerCase().includes(q))
  }, [status, search])

  const totals = useMemo(() => {
    const all = status?.accounts ?? []
    return {
      loaded: all.filter((a) => a.loaded).length,
      problems: all.filter((a) => a.lastReconcile && (a.lastReconcile.error || a.lastReconcile.failed > 0)).length,
    }
  }, [status])

  if (forbidden) {
    return (
      <PageShell>
        <PageHeader title="IMAP server" description="Accounts, resync and sync settings of the IMAP server." />
        <Section flush>
          <EmptyState icon={Lock} title="Super admin only" description="Only the super admin can manage the IMAP server." />
        </Section>
      </PageShell>
    )
  }

  const effective = status?.settings.effective
  const defaults = status?.settings.defaults

  return (
    <PageShell>
      <PageHeader
        title="IMAP server"
        description="The database is the source of truth: IMAP is reconciled with it at start, every few minutes and when the web empties a folder. Resync runs it now; Rebuild deletes an account's IMAP copy and loads it again."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
            <Button size="sm" onClick={() => void act("resync")} disabled={running !== null || resyncAllRunning || !status}>
              <RefreshCw className="mr-1.5 h-4 w-4" /> Resync all
            </Button>
          </>
        }
      />

      <StatGrid className="mb-6">
        <Stat label="Accounts with IMAP" value={status?.accounts.length ?? 0} icon={ServerCog} loading={loading && !status} />
        <Stat label="Loaded" value={totals.loaded} loading={loading && !status} />
        <Stat
          label="Last reconcile failed"
          value={totals.problems}
          icon={totals.problems ? TriangleAlert : undefined}
          loading={loading && !status}
        />
        <Stat
          label="IMAP servers"
          value={replicas}
          hint={status?.resyncAll && !status.resyncAll.finishedAt
            ? `Resync all: ${status.resyncAll.done} of ${status.resyncAll.total}`
            : status?.resyncAll?.finishedAt
              ? `Resync all done ${ago(status.resyncAll.finishedAt)}${status.resyncAll.failed ? `, ${status.resyncAll.failed} failed` : ""}`
              : undefined}
          loading={loading && !status}
        />
      </StatGrid>

      {replicaErrors.length > 0 && (
        <p className="mb-4 text-xs text-red-600">{replicaErrors.join(" · ")}</p>
      )}

      <Section
        className="mb-6"
        title="Sync settings"
        description="For every account on every IMAP server. Leave a field empty for the server's default."
      >
        {form && effective && defaults ? (
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="imap-sync-limit">Messages per folder</Label>
              <Input
                id="imap-sync-limit"
                inputMode="numeric"
                className="h-9 w-44"
                placeholder={`Default ${defaults.syncLimit}`}
                value={form.syncLimit}
                onChange={(e) => setForm({ ...form, syncLimit: e.target.value.replace(/[^\d]/g, "") })}
              />
              <p className="text-xs text-muted-foreground">Newest mail IMAP shows. Now {effective.syncLimit}.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="imap-reconcile">Reconcile every (minutes)</Label>
              <Input
                id="imap-reconcile"
                inputMode="numeric"
                className="h-9 w-44"
                placeholder={`Default ${defaults.reconcileMinutes === -1 ? "off" : defaults.reconcileMinutes}`}
                value={form.reconcileMinutes}
                onChange={(e) => setForm({ ...form, reconcileMinutes: e.target.value.replace(/[^\d-]/g, "") })}
              />
              <p className="text-xs text-muted-foreground">
                -1 turns it off. Now {effective.reconcileMinutes === -1 ? "off" : `every ${effective.reconcileMinutes} min`}.
              </p>
            </div>
            <Button size="sm" className="mb-6" onClick={() => void saveSettings()} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        ) : failed ? (
          <p className="text-sm text-muted-foreground">Settings show once the IMAP server answers.</p>
        ) : (
          <RowsSkeleton rows={2} />
        )}
      </Section>

      <Section flush>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3">
          <div className="relative min-w-[240px] max-w-sm flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by address"
              className="h-9 pl-8 text-sm"
              aria-label="Search accounts"
            />
          </div>
        </div>

        {failed ? (
          <EmptyState icon={TriangleAlert} title="Could not reach the IMAP server" description={failed} />
        ) : loading && !status ? (
          <div className="p-4"><RowsSkeleton rows={6} /></div>
        ) : accounts.length === 0 ? (
          <EmptyState icon={ServerCog} title={search ? "No account matches" : "No account has IMAP on"} />
        ) : (
          <div className="max-h-[calc(100vh-28rem)] min-h-[200px] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">Account</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead>Last reconcile</TableHead>
                  <TableHead>Result</TableHead>
                  <TableHead className="pr-4 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={loading ? "opacity-60" : undefined}>
                {accounts.map((account) => {
                  const last = account.lastReconcile
                  const busy = account.busy || (running?.endsWith(`:${account.email}`) ? running.split(":")[0] : "")
                  return (
                    <TableRow key={account.email}>
                      <TableCell className="pl-5">
                        <div className="text-sm font-medium">{account.email}</div>
                        {account.gluonId && <div className="font-mono text-[11px] text-muted-foreground">{account.gluonId}</div>}
                      </TableCell>
                      <TableCell>
                        {busy ? (
                          <Pill tone="blue">{busy}…</Pill>
                        ) : account.reconciling ? (
                          <Pill tone="blue">reconciling</Pill>
                        ) : account.loaded ? (
                          <Pill tone="green">loaded</Pill>
                        ) : (
                          <Pill tone="amber">not loaded</Pill>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground" title={last?.startedAt}>
                        {ago(last?.startedAt)}
                        {last && <span className="ml-1 text-xs">({last.messages} msgs, {last.durationMs} ms)</span>}
                      </TableCell>
                      <TableCell className="text-sm">
                        {!last ? (
                          <span className="text-muted-foreground">—</span>
                        ) : last.error ? (
                          <Pill tone="red">{last.error}</Pill>
                        ) : (
                          <span className={last.failed ? "text-red-600" : "text-muted-foreground"}>{changes(last)}</span>
                        )}
                      </TableCell>
                      <TableCell className="pr-4 text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8"
                            disabled={running !== null || Boolean(account.busy)}
                            onClick={() => void act("resync", account.email)}
                          >
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Resync
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 text-red-600 hover:text-red-700"
                            disabled={running !== null || Boolean(account.busy)}
                            onClick={() => setConfirm(account.email)}
                          >
                            <Hammer className="mr-1.5 h-3.5 w-3.5" /> Rebuild
                          </Button>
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

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Rebuild the IMAP copy of {confirm}?</AlertDialogTitle>
            <AlertDialogDescription>
              The IMAP server deletes what it holds for this account and loads it again from the database. No mail is
              deleted, but connected mail apps are logged out and download the account again. Use Resync first; rebuild
              when resync does not fix it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirm && void act("rebuild", confirm)}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              Rebuild
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageShell>
  )
}
