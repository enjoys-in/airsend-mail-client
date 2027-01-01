"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { Globe, Lock, Megaphone, MoreHorizontal, Pencil, Plus, Square, Trash2 } from "lucide-react"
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
import { noticeHtmlText } from "@/components/system-notifications/notice-html"
import { noticesAdminApi, NoticeApiError, type NoticeAdmin, type NoticeFilter, type NoticeStatus } from "../_lib/api"
import { AUDIENCE_LABEL, BROADCAST_REACH, NOTICES_HREF } from "./NoticeEditor"

const STATUS: Record<NoticeStatus, { label: string; tone: Tone }> = {
  active: { label: "Live", tone: "green" },
  scheduled: { label: "Scheduled", tone: "blue" },
  ended: { label: "Ended", tone: "neutral" },
  sent: { label: "Sent", tone: "neutral" },
  deleted: { label: "Deleted", tone: "red" },
}

const LEVEL_TONE: Record<NoticeAdmin["level"], Tone> = { info: "blue", success: "green", warning: "amber", critical: "red" }

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : null)

const isBroadcast = (n: NoticeAdmin) => n.kind === "broadcast"

function audienceOf(n: NoticeAdmin): string {
  if (isBroadcast(n)) return "Browsers that allowed notifications"
  if (n.audience === "users") {
    const emails = n.target_emails ?? []
    return emails.length <= 2 ? emails.join(", ") : `${emails.slice(0, 2).join(", ")} and ${emails.length - 2} more`
  }
  const who = AUDIENCE_LABEL[n.audience] ?? n.audience
  if (n.scope_domain) return `${who} · ${n.scope_domain}`
  if (n.scope_org_id != null) return `${who} · ${n.scope_org_name ?? "organization"} (#${n.scope_org_id})`
  return who
}

type Confirm = { kind: "end" | "delete"; notice: NoticeAdmin }

/** The message in one or two lines of text (an HTML one without its markup). */
const snippet = (n: NoticeAdmin) => (n.format === "html" ? noticeHtmlText(n.message) : n.message)

/** When, in the list: a notification's window; a broadcast's send time. */
function WhenCell({ n }: { n: NoticeAdmin }) {
  if (isBroadcast(n)) {
    if (n.sent_at) return <div>Sent {when(n.sent_at)}</div>
    if (n.status === "ended") return <div>Cancelled · was for {when(n.starts_at)}</div>
    return <div>Sends {when(n.starts_at)}</div>
  }
  return (
    <>
      <div>From {when(n.starts_at)}</div>
      <div>{n.expires_at ? `${n.status === "ended" ? "Ended" : "Until"} ${when(n.expires_at)}` : "Until ended"}</div>
    </>
  )
}

/** Reach, in the list: how many dismissed a notification; what a broadcast reached. */
function ReachCell({ n }: { n: NoticeAdmin }) {
  if (!isBroadcast(n)) return <span className="tabular-nums">{n.dismissed_count} dismissed</span>
  if (!n.sent_at) return <span className="text-muted-foreground">—</span>
  const d = n.delivery
  if (!d) return <span className="text-muted-foreground">Sent, no result</span>
  return (
    <span className="tabular-nums" title={`${d.targeted} browsers targeted · ${d.sent} sent · ${d.failed} failed · ${d.removed} expired removed`}>
      {d.sent} of {d.targeted} browsers
      {(d.failed > 0 || d.removed > 0) && (
        <span className="block text-[11px] text-muted-foreground">{d.failed} failed · {d.removed} expired removed</span>
      )}
    </span>
  )
}

/**
 * h-panel, super admin only (/h-panel/sp/notifications): everything sent and scheduled. Notifications show in the
 * webmail and h-panel (the strip under the top bar and the Notifications menu); browser pushes (broadcasts) went to the
 * browsers of signed-in users who allowed notifications, with what they reached. Filter, open one to change it (its
 * own page, /new for a new one), end or cancel it now, or delete it; every change reaches the people it is for at once.
 */
export function NotificationsAdmin() {
  const { toast } = useToast()
  const [filter, setFilter] = useState<NoticeFilter>("all")
  const [rows, setRows] = useState<NoticeAdmin[] | null>(null)
  const [failed, setFailed] = useState("")
  const [forbidden, setForbidden] = useState(false)
  const [missing, setMissing] = useState(false)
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

  const runConfirm = async () => {
    if (!confirm) return
    setBusy(true)
    try {
      if (confirm.kind === "end") await noticesAdminApi.end(confirm.notice.id)
      else await noticesAdminApi.remove(confirm.notice.id)
      toast({
        title: confirm.kind === "delete" ? "Notification deleted" : confirm.notice.status === "scheduled" ? "Cancelled" : "Notification ended",
      })
      setConfirm(null)
      await load()
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Something went wrong", variant: "destructive" })
    } finally {
      setBusy(false)
    }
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
        description="Notices for webmail users and h-panel admins, in the strip under the top bar and the Notifications menu, and one-off browser pushes. Everything sent and scheduled is listed here."
        actions={
          <Button asChild className="gap-1.5">
            <Link href={`${NOTICES_HREF}/new`}><Plus className="size-4" /> New notification</Link>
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
              <SelectItem value="past">Ended or sent</SelectItem>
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
            description="Write one to tell every user, only admins, one domain or organization, or specific people; or push one to browsers."
            action={<Button size="sm" asChild><Link href={`${NOTICES_HREF}/new`}>New notification</Link></Button>} />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[280px]">Notification</TableHead>
                  <TableHead>Who</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Reach</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((n) => {
                  const broadcast = isBroadcast(n)
                  const Icon = broadcast ? Globe : LEVEL_STYLE[n.level].icon
                  const open = n.status === "active" || n.status === "scheduled"
                  const editable = broadcast ? n.status === "scheduled" : true
                  const text = snippet(n)
                  return (
                    <TableRow key={n.id}>
                      <TableCell>
                        <div className="flex items-start gap-2.5">
                          <Icon className={`mt-0.5 size-4 shrink-0 ${broadcast ? "text-violet-600 dark:text-violet-300" : LEVEL_STYLE[n.level].iconClass}`} aria-hidden />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {editable ? (
                                <Link href={`${NOTICES_HREF}/${encodeURIComponent(n.id)}`} className="font-medium hover:underline">{n.title}</Link>
                              ) : (
                                <span className="font-medium">{n.title}</span>
                              )}
                              {broadcast ? (
                                <Pill tone="violet">browser push</Pill>
                              ) : (
                                <Pill tone={LEVEL_TONE[n.level]}>{n.level}</Pill>
                              )}
                              {n.format === "html" && <Pill>HTML</Pill>}
                              {!broadcast && !n.dismissible && <Pill>stays</Pill>}
                            </div>
                            <p className="mt-0.5 line-clamp-2 max-w-xl whitespace-pre-line text-xs text-muted-foreground">{text}</p>
                            {n.link_url && <p className="mt-0.5 truncate text-xs text-muted-foreground">{n.link_label || "Link"}: {n.link_url}</p>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[220px] text-sm" title={broadcast ? BROADCAST_REACH : n.audience === "users" ? (n.target_emails ?? []).join(", ") : undefined}>
                        <span className="line-clamp-2 break-words">{audienceOf(n)}</span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground"><WhenCell n={n} /></TableCell>
                      <TableCell>
                        <Pill tone={(STATUS[n.status] ?? STATUS.ended).tone}>
                          {broadcast && n.status === "ended" ? "Cancelled" : (STATUS[n.status] ?? STATUS.ended).label}
                        </Pill>
                      </TableCell>
                      <TableCell className="text-right text-sm"><ReachCell n={n} /></TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${n.title}`}>
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {editable && (
                              <DropdownMenuItem asChild>
                                <Link href={`${NOTICES_HREF}/${encodeURIComponent(n.id)}`}><Pencil className="mr-2 size-4" /> Edit</Link>
                              </DropdownMenuItem>
                            )}
                            {open && (
                              <DropdownMenuItem onClick={() => setConfirm({ kind: "end", notice: n })}>
                                <Square className="mr-2 size-4" /> {n.status === "scheduled" ? "Cancel" : "End now"}
                              </DropdownMenuItem>
                            )}
                            {(editable || open) && <DropdownMenuSeparator />}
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

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && !busy && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.kind === "delete"
                ? `Delete "${confirm.notice.title}"?`
                : confirm?.notice.status === "scheduled"
                  ? `Cancel "${confirm.notice.title}"?`
                  : `End "${confirm?.notice.title}" now?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "delete"
                ? confirm.notice.kind === "broadcast"
                  ? "It disappears from this list. Browser notifications already shown stay where they are."
                  : "It disappears from every screen at once and from this list."
                : confirm?.notice.status === "scheduled"
                  ? "It never goes out, and stays in this list as cancelled."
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
              {busy ? "Working…" : confirm?.kind === "delete" ? "Delete" : confirm?.notice.status === "scheduled" ? "Cancel it" : "End now"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageShell>
  )
}
