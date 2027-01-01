"use client"

import { useCallback, useEffect, useState } from "react"
import { Lock, Megaphone, MoreHorizontal, Pencil, Plus, Square, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/components/ui/use-toast"
import { EmptyState, PageHeader, PageShell, Pill, RowsSkeleton, Section, type Tone } from "@/components/h-panel/kit"
import { LEVEL_STYLE } from "@/components/system-notifications/NoticeCard"
import { noticesAdminApi, NoticeApiError, type NoticeAdmin, type NoticeFilter, type NoticeInput, type NoticeStatus } from "../_lib/api"
import { AUDIENCE_LABEL, NoticeForm } from "./NoticeForm"

const STATUS: Record<NoticeStatus, { label: string; tone: Tone }> = {
  active: { label: "Live", tone: "green" },
  scheduled: { label: "Scheduled", tone: "blue" },
  ended: { label: "Ended", tone: "neutral" },
  deleted: { label: "Deleted", tone: "red" },
}

const LEVEL_TONE: Record<NoticeAdmin["level"], Tone> = { info: "blue", success: "green", warning: "amber", critical: "red" }

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : null)

function audienceOf(n: NoticeAdmin): string {
  const who = AUDIENCE_LABEL[n.audience]
  if (n.scope_domain) return `${who} · ${n.scope_domain}`
  if (n.scope_org_id != null) return `${who} · ${n.scope_org_name ?? "organization"} (#${n.scope_org_id})`
  return who
}

type Confirm = { kind: "end" | "delete"; notice: NoticeAdmin }

/**
 * h-panel, super admin only: the notifications AirSend shows in the webmail and h-panel (the banner under the top bar
 * and the Notifications menu). Write one, schedule it, change it, end it now or delete it; every change reaches the
 * people it is for at once.
 */
export function NotificationsAdmin() {
  const { toast } = useToast()
  const [filter, setFilter] = useState<NoticeFilter>("all")
  const [rows, setRows] = useState<NoticeAdmin[] | null>(null)
  const [failed, setFailed] = useState("")
  const [forbidden, setForbidden] = useState(false)
  const [missing, setMissing] = useState(false)
  const [editing, setEditing] = useState<NoticeAdmin | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setRows(await noticesAdminApi.list(filter))
      setFailed("")
    } catch (e) {
      const status = e instanceof NoticeApiError ? e.status : 0
      if (status === 403) setForbidden(true)
      else if (status === 404) setMissing(true)
      else setFailed(e instanceof Error ? e.message : "Could not load notifications")
    }
  }, [filter])

  useEffect(() => {
    setRows(null)
    void load()
    // Scheduled ones go live and timed ones end while the page is open
    const timer = setInterval(() => void load(), 60_000)
    return () => clearInterval(timer)
  }, [load])

  const save = async (input: Partial<NoticeInput>) => {
    if (editing) {
      await noticesAdminApi.update(editing.id, input)
      toast({ title: "Notification updated" })
    } else {
      const created = await noticesAdminApi.create(input as NoticeInput)
      toast({ title: created.status === "scheduled" ? "Notification scheduled" : "Notification sent" })
    }
    await load()
  }

  const runConfirm = async () => {
    if (!confirm) return
    setBusy(true)
    try {
      if (confirm.kind === "end") await noticesAdminApi.end(confirm.notice.id)
      else await noticesAdminApi.remove(confirm.notice.id)
      toast({ title: confirm.kind === "end" ? "Notification ended" : "Notification deleted" })
      setConfirm(null)
      await load()
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Something went wrong", variant: "destructive" })
    } finally {
      setBusy(false)
    }
  }

  const openForm = (notice: NoticeAdmin | null) => {
    setEditing(notice)
    setFormOpen(true)
  }

  if (forbidden || missing) {
    return (
      <PageShell>
        <PageHeader title="Notifications" />
        <Section flush>
          {forbidden ? (
            <EmptyState icon={Lock} title="Super admin only" description="Only the AirSend super admin sends notifications." />
          ) : (
            <EmptyState icon={Megaphone} title="Not available" description="This API has no notifications yet." />
          )}
        </Section>
      </PageShell>
    )
  }

  return (
    <PageShell>
      <PageHeader
        title="Notifications"
        description="Notices for webmail users and h-panel admins. They appear at once in the banner under the top bar and in the Notifications menu; whoever is offline sees them next time."
        actions={
          <Button onClick={() => openForm(null)} className="gap-1.5">
            <Plus className="size-4" /> New notification
          </Button>
        }
      />

      <Section
        flush
        title="Sent and scheduled"
        actions={
          <Select value={filter} onValueChange={(v) => setFilter(v as NoticeFilter)}>
            <SelectTrigger className="h-8 w-[140px] text-sm" aria-label="Filter"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="active">Live</SelectItem>
              <SelectItem value="scheduled">Scheduled</SelectItem>
              <SelectItem value="past">Ended</SelectItem>
            </SelectContent>
          </Select>
        }
      >
        {failed ? (
          <EmptyState icon={Megaphone} title="Could not load notifications" description={failed}
            action={<Button variant="outline" size="sm" onClick={() => void load()}>Try again</Button>} />
        ) : rows === null ? (
          <RowsSkeleton rows={4} />
        ) : rows.length === 0 ? (
          <EmptyState icon={Megaphone} title={filter === "all" ? "No notifications yet" : "None here"}
            description="Write one to tell every user, only admins, or one domain or organization."
            action={<Button size="sm" onClick={() => openForm(null)}>New notification</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[280px]">Notification</TableHead>
                  <TableHead>Who</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Dismissed</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((n) => {
                  const Icon = LEVEL_STYLE[n.level].icon
                  const open = n.status === "active" || n.status === "scheduled"
                  return (
                    <TableRow key={n.id}>
                      <TableCell>
                        <div className="flex items-start gap-2.5">
                          <Icon className={`mt-0.5 size-4 shrink-0 ${LEVEL_STYLE[n.level].iconClass}`} aria-hidden />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-medium">{n.title}</span>
                              <Pill tone={LEVEL_TONE[n.level]}>{n.level}</Pill>
                              {!n.dismissible && <Pill>stays</Pill>}
                            </div>
                            <p className="mt-0.5 line-clamp-2 max-w-xl whitespace-pre-line text-xs text-muted-foreground">{n.message}</p>
                            {n.link_url && <p className="mt-0.5 truncate text-xs text-muted-foreground">{n.link_label || "Link"}: {n.link_url}</p>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{audienceOf(n)}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        <div>From {when(n.starts_at)}</div>
                        <div>{n.expires_at ? `${n.status === "ended" ? "Ended" : "Until"} ${when(n.expires_at)}` : "Until ended"}</div>
                      </TableCell>
                      <TableCell><Pill tone={STATUS[n.status].tone}>{STATUS[n.status].label}</Pill></TableCell>
                      <TableCell className="text-right tabular-nums text-sm">{n.dismissed_count}</TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${n.title}`}>
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openForm(n)}><Pencil className="mr-2 size-4" /> Edit</DropdownMenuItem>
                            {open && (
                              <DropdownMenuItem onClick={() => setConfirm({ kind: "end", notice: n })}>
                                <Square className="mr-2 size-4" /> {n.status === "scheduled" ? "Cancel" : "End now"}
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-red-600 focus:text-red-600" onClick={() => setConfirm({ kind: "delete", notice: n })}>
                              <Trash2 className="mr-2 size-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Section>

      <NoticeForm open={formOpen} notice={editing} onOpenChange={setFormOpen} onSubmit={save} />

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && !busy && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.kind === "delete" ? `Delete "${confirm.notice.title}"?` : `End "${confirm?.notice.title}" now?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "delete"
                ? "It disappears from every screen at once and from this list."
                : "It disappears from every screen at once and stays in this list as ended."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              className={confirm?.kind === "delete" ? "bg-red-600 text-white hover:bg-red-700" : undefined}
              onClick={(e) => {
                e.preventDefault()
                void runConfirm()
              }}
            >
              {busy ? "Working…" : confirm?.kind === "delete" ? "Delete" : "End now"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageShell>
  )
}
