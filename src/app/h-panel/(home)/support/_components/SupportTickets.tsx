"use client"

import axios from "axios"
import { CheckCircle2, Download, LifeBuoy, Loader2, Lock, MessageSquareReply, Paperclip, RefreshCw, Search, Star, XCircle } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/components/ui/use-toast"
import { SomethingWentWrong } from "@/components/common/SomethingWentWrong"
import { API } from "@/lib/api/handler"
import { EmptyState, PageHeader, PageShell, Pill, RowsSkeleton, Section, Stat, StatGrid, type Tone } from "@/components/h-panel/kit"

// h-panel › Support tickets (super admin): the tickets sent from the support chat (apiv2 /admin/support/tickets),
// with search and a status filter; a ticket opens on the side with its text, context, files and replies, a reply
// box (mailed to the user, status answered) and Close. Users rate answered tickets (and ended chat conversations)
// 1 to 5: each ticket shows its rating, and the averages are on top.

type Status = "open" | "answered" | "closed"

interface Reply {
  body: string
  by: string
  at: string
  emailed: boolean
}

export interface AdminTicket {
  id: string
  ref: string
  type: string
  category: string | null
  subject: string
  description: string
  status: Status
  email: string
  reply_to: string
  name: string | null
  org: string | null
  context: Record<string, string>
  replies: Reply[]
  attachments: { id: string; filename: string; content_type: string; size: number }[]
  created_at: string
  answered_at: string | null
  closed_at: string | null
  /** The user's rating of the answer (an API without ratings leaves it out). */
  rating?: { score: number; comment: string | null; at: string } | null
}

interface RatingSummary {
  count: number
  average: number | null
}

interface ListResult {
  items: AdminTicket[]
  total: number
  counts: Record<Status, number>
  ratings?: { tickets: RatingSummary; chat: RatingSummary }
}

function Stars({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-500" aria-label={`${score} out of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} className={`h-3.5 w-3.5 ${i < score ? "fill-current" : "opacity-30"}`} />
      ))}
    </span>
  )
}

const STATUS: Record<Status, { label: string; tone: Tone }> = {
  open: { label: "Open", tone: "blue" },
  answered: { label: "Answered", tone: "green" },
  closed: { label: "Closed", tone: "neutral" },
}

const CONTEXT_LABELS: Record<string, string> = { version: "App version", route: "Page", browser: "Browser", os: "OS", language: "Language", org: "Organization" }

function errorMessage(error: unknown, fallback: string): string {
  const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
  return message || (error instanceof Error ? error.message : fallback)
}

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "")
const size = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`)

/** A ticket's files, fetched as blobs through the admin proxy (never cached in the browser). */
function Attachments({ ticket }: { ticket: AdminTicket }) {
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [failed, setFailed] = useState<Record<string, boolean>>({})
  // Fetched again only when the files change, not when a reply updates the ticket
  const ids = ticket.attachments.map((a) => a.id).join(",")
  useEffect(() => {
    let live = true
    const made: string[] = []
    for (const id of ids ? ids.split(",") : []) {
      const a = { id }
      API.supportTicketAttachment(ticket.id, a.id).then(
        ({ data }) => {
          const url = URL.createObjectURL(data)
          made.push(url)
          if (live) setUrls((u) => ({ ...u, [a.id]: url }))
          else URL.revokeObjectURL(url)
        },
        () => live && setFailed((f) => ({ ...f, [a.id]: true })),
      )
    }
    return () => {
      live = false
      made.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [ticket.id, ids])

  if (ticket.attachments.length === 0) return null
  return (
    <div className="space-y-2">
      <h4 className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Paperclip className="h-3.5 w-3.5" /> Attachments
      </h4>
      <div className="grid gap-2">
        {ticket.attachments.map((a) => {
          const url = urls[a.id]
          return (
            <figure key={a.id} className="m-0 overflow-hidden rounded-lg border border-border/70">
              {url && a.content_type.startsWith("image/") && (
                // eslint-disable-next-line @next/next/no-img-element -- a blob: URL of the admin's own fetch
                <img src={url} alt={a.filename} className="max-h-80 w-full bg-muted object-contain" />
              )}
              {url && a.content_type.startsWith("video/") && <video src={url} controls className="max-h-80 w-full bg-black" />}
              <figcaption className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                <span className="truncate">
                  {a.filename} · {size(a.size)}
                </span>
                {failed[a.id] ? (
                  <span className="text-red-600">Could not load</span>
                ) : url ? (
                  <a href={url} download={a.filename} className="inline-flex items-center gap-1 text-primary hover:underline">
                    <Download className="h-3.5 w-3.5" /> Download
                  </a>
                ) : (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                )}
              </figcaption>
            </figure>
          )
        })}
      </div>
    </div>
  )
}

function TicketDetail({ ticket, onChange }: { ticket: AdminTicket; onChange: (t: AdminTicket) => void }) {
  const { toast } = useToast()
  const [reply, setReply] = useState("")
  const [sending, setSending] = useState(false)
  const [closing, setClosing] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  const closed = ticket.status === "closed"

  const send = async () => {
    const message = reply.trim()
    if (!message) return
    setSending(true)
    try {
      const { data } = await API.replySupportTicket(ticket.id, message)
      if (!data?.success) throw new Error(data?.message)
      onChange(data.result.ticket as AdminTicket)
      setReply("")
      if (data.result.emailed) toast({ title: "Reply sent", description: `Mailed to ${ticket.reply_to}.` })
      else toast({ variant: "destructive", title: "Reply saved, not mailed", description: "The mail could not be sent. The user still sees the reply under My tickets." })
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not send the reply") })
    } finally {
      setSending(false)
    }
  }

  const close = async () => {
    setClosing(true)
    try {
      const { data } = await API.closeSupportTicket(ticket.id)
      if (!data?.success) throw new Error(data?.message)
      onChange(data.result.ticket as AdminTicket)
      toast({ title: `${ticket.ref} closed` })
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not close the ticket") })
    } finally {
      setClosing(false)
    }
  }

  const status = STATUS[ticket.status] ?? STATUS.open
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Pill tone={status.tone}>{status.label}</Pill>
        <Pill>{ticket.category ? `${ticket.type} · ${ticket.category}` : ticket.type}</Pill>
        <span className="text-xs text-muted-foreground">{when(ticket.created_at)}</span>
      </div>

      <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">From</dt>
        <dd className="m-0 break-all">{ticket.name ? `${ticket.name} <${ticket.email}>` : ticket.email}</dd>
        <dt className="text-muted-foreground">Reply to</dt>
        <dd className="m-0 break-all">{ticket.reply_to}</dd>
        {Object.entries(ticket.context ?? {}).map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{CONTEXT_LABELS[k] ?? k}</dt>
            <dd className="m-0 break-all">{v}</dd>
          </div>
        ))}
      </dl>

      <p className="whitespace-pre-wrap break-words rounded-lg bg-muted/50 p-3 text-sm">{ticket.description}</p>

      {ticket.rating && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">The user rated the answer</span>
            <Stars score={ticket.rating.score} />
          </div>
          {ticket.rating.comment && <p className="m-0 mt-1.5 whitespace-pre-wrap break-words">{ticket.rating.comment}</p>}
        </div>
      )}

      <Attachments ticket={ticket} />

      {ticket.replies.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground">Replies</h4>
          {ticket.replies.map((r, i) => (
            <div key={`${r.at}-${i}`} className="rounded-lg border border-border/70 p-3 text-sm">
              <div className="mb-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  {r.by} · {when(r.at)}
                </span>
                {!r.emailed && <span className="text-amber-700 dark:text-amber-400">not mailed</span>}
              </div>
              <p className="m-0 whitespace-pre-wrap break-words">{r.body}</p>
            </div>
          ))}
        </div>
      )}

      {closed ? (
        <p className="text-sm text-muted-foreground">Closed {when(ticket.closed_at)}.</p>
      ) : (
        <div className="space-y-2">
          <Textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder={`Reply to ${ticket.name || ticket.reply_to}… It is mailed to them and shown under My tickets in the chat.`}
            rows={5}
            maxLength={10000}
            disabled={sending}
            aria-label="Reply"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmClose(true)} disabled={closing || sending}>
              <XCircle className="mr-1.5 h-4 w-4" /> Close ticket
            </Button>
            <Button size="sm" onClick={() => void send()} disabled={sending || reply.trim().length < 2}>
              {sending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <MessageSquareReply className="mr-1.5 h-4 w-4" />}
              Send reply
            </Button>
          </div>
        </div>
      )}

      <AlertDialog open={confirmClose} onOpenChange={setConfirmClose}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Close {ticket.ref}?</AlertDialogTitle>
            <AlertDialogDescription>It can&apos;t be replied to after that. The user sees it as closed under My tickets.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep open</AlertDialogCancel>
            <AlertDialogAction onClick={() => void close()}>Close ticket</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export function SupportTickets() {
  const [status, setStatus] = useState<"" | Status>("")
  const [query, setQuery] = useState("")
  const [q, setQ] = useState("")
  const [data, setData] = useState<ListResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [selected, setSelected] = useState<AdminTicket | null>(null)
  const seq = useRef(0)

  // Search as you type, a moment after the last key
  useEffect(() => {
    const t = setTimeout(() => setQ(query.trim()), 300)
    return () => clearTimeout(t)
  }, [query])

  const load = useCallback(async () => {
    const mine = ++seq.current
    setLoading(true)
    try {
      const { data: res } = await API.supportTickets({ ...(status ? { status } : {}), ...(q ? { q } : {}) })
      if (!res?.success) throw new Error(res?.message)
      if (mine === seq.current) {
        setData(res.result as ListResult)
        setError(null)
      }
    } catch (e) {
      if (mine === seq.current) setError(e)
    } finally {
      if (mine === seq.current) setLoading(false)
    }
  }, [status, q])

  useEffect(() => {
    void load()
  }, [load])

  const update = useCallback((t: AdminTicket) => {
    setSelected(t)
    setData((d) => (d ? { ...d, items: d.items.map((x) => (x.id === t.id ? t : x)) } : d))
  }, [])

  const counts = data?.counts ?? { open: 0, answered: 0, closed: 0 }
  const total = counts.open + counts.answered + counts.closed
  const ratings = data?.ratings

  if (axios.isAxiosError(error) && error.response?.status === 403) {
    return (
      <PageShell>
        <PageHeader title="Support tickets" description="Help requests sent from the support chat." />
        <Section flush>
          <EmptyState icon={Lock} title="Super admin only" description="Only the super admin can see support tickets." />
        </Section>
      </PageShell>
    )
  }
  if (error && !data) return <SomethingWentWrong />

  return (
    <PageShell>
      <PageHeader
        title="Support tickets"
        description="Help requests sent from the support chat. A reply is mailed to the user and shown under My tickets in their chat."
      />

      <StatGrid className="mb-6 lg:grid-cols-5">
        <Stat label="All tickets" value={total} icon={LifeBuoy} loading={!data} />
        <Stat label="Open" value={counts.open} loading={!data} />
        <Stat label="Answered" value={counts.answered} icon={CheckCircle2} loading={!data} />
        <Stat label="Closed" value={counts.closed} loading={!data} />
        <Stat
          label="Satisfaction"
          icon={Star}
          loading={!data}
          value={ratings?.tickets.average != null ? `${ratings.tickets.average}/5` : "—"}
          hint={
            ratings
              ? `${ratings.tickets.count} answer${ratings.tickets.count === 1 ? "" : "s"} rated · chats ${ratings.chat.average != null ? `${ratings.chat.average}/5 (${ratings.chat.count})` : "not rated yet"}`
              : undefined
          }
        />
      </StatGrid>

      <Section flush>
        <div className="flex flex-wrap items-center gap-2 border-b border-border/70 px-4 py-3">
          <Tabs value={status || "all"} onValueChange={(v) => setStatus(v === "all" ? "" : (v as Status))}>
            <TabsList className="h-9">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="open">Open</TabsTrigger>
              <TabsTrigger value="answered">Answered</TabsTrigger>
              <TabsTrigger value="closed">Closed</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="relative ml-auto min-w-[220px] max-w-xs flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search ref, subject or email" className="h-9 pl-8 text-sm" aria-label="Search tickets" />
          </div>
          <Button variant="ghost" size="sm" className="h-9" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>

        {!data ? (
          <RowsSkeleton rows={6} />
        ) : data.items.length === 0 ? (
          <EmptyState icon={LifeBuoy} title="No tickets" description={q || status ? "Nothing matches this filter." : "No one has sent a ticket from the support chat yet."} />
        ) : (
          <div className="max-h-[calc(100vh-24rem)] min-h-[200px] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">Ticket</TableHead>
                  <TableHead>From</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead className="pr-4 text-right">Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((t) => {
                  const s = STATUS[t.status] ?? STATUS.open
                  return (
                    <TableRow key={t.id} className="cursor-pointer" onClick={() => setSelected(t)}>
                      <TableCell className="max-w-[340px] pl-5">
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <span className="font-mono">{t.ref}</span>
                          {t.attachments.length > 0 && <Paperclip className="h-3 w-3" aria-label={`${t.attachments.length} attached`} />}
                        </div>
                        <div className="truncate text-sm font-medium">{t.subject}</div>
                      </TableCell>
                      <TableCell className="max-w-[220px] truncate text-sm">{t.name ? `${t.name}` : t.email}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{t.type}</TableCell>
                      <TableCell>
                        <Pill tone={s.tone}>{s.label}</Pill>
                      </TableCell>
                      <TableCell>{t.rating ? <Stars score={t.rating.score} /> : <span className="text-xs text-muted-foreground">—</span>}</TableCell>
                      <TableCell className="pr-4 text-right text-xs text-muted-foreground">{when(t.created_at)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Section>

      <Sheet open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {selected && (
            <>
              <SheetHeader className="mb-4 text-left">
                <SheetTitle className="pr-6">
                  <span className="mr-2 font-mono text-sm text-muted-foreground">{selected.ref}</span>
                  {selected.subject}
                </SheetTitle>
                <SheetDescription>{selected.reply_to}</SheetDescription>
              </SheetHeader>
              <TicketDetail key={selected.id} ticket={selected} onChange={update} />
            </>
          )}
        </SheetContent>
      </Sheet>
    </PageShell>
  )
}
