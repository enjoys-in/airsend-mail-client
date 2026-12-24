"use client"

import { Fragment, useCallback, useEffect, useState } from "react"
import moment from "moment"
import { ChevronDown, ChevronRight, Inbox, Loader2, RotateCw, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/components/ui/use-toast"
import { EmptyState, Pill, RowsSkeleton } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import { DELIVERY_TONE, DeliveryStatus, errorMessage, WebhookDelivery, WebhookEndpoint } from "./types"
import { useAdminCacheTick } from "@/hooks/use-cached-api"

const LIMIT = 25
const FILTERS = ["all", "failed", "success", "pending", "cancelled"] as const
type Filter = (typeof FILTERS)[number]
const REDELIVERABLE: DeliveryStatus[] = ["failed", "cancelled"]

export function DeliveriesSheet({ endpoint, onClose, retentionDays }: { endpoint: WebhookEndpoint | null; onClose: () => void; retentionDays: number }) {
  const { toast } = useToast()
  const [filter, setFilter] = useState<Filter>("all")
  const [page, setPage] = useState(1)
  const [items, setItems] = useState<WebhookDelivery[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [detail, setDetail] = useState<Record<string, WebhookDelivery>>({})
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!endpoint) return
    setLoading(true)
    try {
      const { data } = await API.getWebhookDeliveries(endpoint.id, { status: filter === "all" ? undefined : filter, page, limit: LIMIT })
      if (!data.success) throw new Error(data.message)
      setItems(data.result.items)
      setTotal(data.result.total)
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not load deliveries") })
    } finally {
      setLoading(false)
    }
  }, [endpoint, filter, page, toast])

  // Re-read when the background refresh of a stored admin response brings new data
  const cacheTick = useAdminCacheTick()
  useEffect(() => {
    setFilter("all")
    setPage(1)
    setExpanded(null)
    setDetail({})
  }, [endpoint?.id])

  useEffect(() => {
    void load()
  }, [load, cacheTick])

  const toggleRow = async (row: WebhookDelivery) => {
    if (expanded === row.id) return setExpanded(null)
    setExpanded(row.id)
    if (detail[row.id] || !endpoint) return
    try {
      const { data } = await API.getWebhookDelivery(endpoint.id, row.id)
      if (data.success) setDetail((prev) => ({ ...prev, [row.id]: data.result }))
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not load the delivery") })
    }
  }

  const redeliver = async (row: WebhookDelivery) => {
    if (!endpoint) return
    setBusy(row.id)
    try {
      const { data } = await API.redeliverWebhookDelivery(endpoint.id, row.id)
      if (!data.success) throw new Error(data.message)
      toast({ title: "Redelivery queued" })
      setItems((prev) => prev.map((d) => (d.id === row.id ? { ...d, status: "pending" } : d)))
      setTimeout(() => void load(), 2500)
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not redeliver") })
    } finally {
      setBusy(null)
    }
  }

  const redeliverFailed = async () => {
    if (!endpoint) return
    setBusy("all")
    try {
      const { data } = await API.redeliverFailedWebhookDeliveries(endpoint.id)
      if (!data.success) throw new Error(data.message)
      toast({ title: `${data.result.queued} deliveries queued again` })
      setTimeout(() => void load(), 2500)
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not redeliver") })
    } finally {
      setBusy(null)
    }
  }

  const clear = async () => {
    if (!endpoint) return
    setBusy("clear")
    try {
      const status = filter === "all" || filter === "pending" ? undefined : filter
      const { data } = await API.clearWebhookDeliveries(endpoint.id, status)
      if (!data.success) throw new Error(data.message)
      toast({ title: `${data.result.deleted} deliveries cleared` })
      setPage(1)
      void load()
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not clear the log") })
    } finally {
      setBusy(null)
    }
  }

  const pages = Math.max(1, Math.ceil(total / LIMIT))

  return (
    <Sheet open={!!endpoint} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle>Deliveries — {endpoint?.name}</SheetTitle>
          <SheetDescription className="break-all font-mono text-xs">{endpoint?.url}</SheetDescription>
        </SheetHeader>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <Tabs value={filter} onValueChange={(v) => { setFilter(v as Filter); setPage(1) }}>
            <TabsList>
              {FILTERS.map((f) => (
                <TabsTrigger key={f} value={f} className="capitalize">{f}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
              <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
            <Button size="sm" variant="outline" onClick={() => void redeliverFailed()} disabled={busy !== null}>
              {busy === "all" && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Redeliver all failed
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="outline" className="text-red-600" disabled={busy !== null}>
                  <Trash2 className="mr-1.5 h-4 w-4" /> Clear log
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear the delivery log?</AlertDialogTitle>
                  <AlertDialogDescription>
                    {filter === "all" || filter === "pending"
                      ? "Every finished delivery (success, failed, cancelled) of this webhook is deleted. Queued retries are kept."
                      : `Every ${filter} delivery of this webhook is deleted.`}{" "}
                    Failed deliveries cannot be redelivered afterwards.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => void clear()} className="bg-red-600 text-white hover:bg-red-700">Clear</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Kept {retentionDays} days. Failed deliveries keep the full payload (raw message included) so you can redeliver them; successful ones drop the raw message.
        </p>

        <div className="mt-4 rounded-xl border border-border/70">
          {loading && items.length === 0 ? (
            <RowsSkeleton rows={6} />
          ) : items.length === 0 ? (
            <EmptyState icon={Inbox} title="No deliveries" description="Events sent to this webhook appear here." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-6 pl-3" />
                  <TableHead>Event</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Attempts</TableHead>
                  <TableHead>Response</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead className="pr-3 text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((row) => {
                  const open = expanded === row.id
                  const full = detail[row.id]
                  return (
                    <Fragment key={row.id}>
                      <TableRow className="cursor-pointer" onClick={() => void toggleRow(row)}>
                        <TableCell className="pl-3 text-muted-foreground">
                          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </TableCell>
                        <TableCell><code className="font-mono text-xs">{row.event}</code></TableCell>
                        <TableCell><Pill tone={DELIVERY_TONE[row.status]} className="capitalize">{row.status}</Pill></TableCell>
                        <TableCell className="text-sm tabular-nums">{row.attempts}</TableCell>
                        <TableCell className="max-w-[220px] truncate text-xs text-muted-foreground" title={row.error ?? undefined}>
                          {row.response_status ? `HTTP ${row.response_status}` : row.error ?? "-"}
                          {row.duration_ms !== null && <span className="ml-1">· {row.duration_ms} ms</span>}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground" title={new Date(row.created_at).toLocaleString()}>
                          {moment(row.created_at).fromNow()}
                          {row.status === "pending" && row.next_retry_at && (
                            <span className="block">retry {moment(row.next_retry_at).fromNow()}</span>
                          )}
                        </TableCell>
                        <TableCell className="pr-3 text-right" onClick={(e) => e.stopPropagation()}>
                          {REDELIVERABLE.includes(row.status) && (
                            <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => void redeliver(row)}>
                              {busy === row.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Redeliver"}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                      {open && (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={7} className="bg-muted/40 px-4 py-3">
                            {!full ? (
                              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                            ) : (
                              <div className="grid gap-3 lg:grid-cols-2">
                                <div className="min-w-0">
                                  <p className="mb-1 text-xs font-medium">Payload sent <span className="font-normal text-muted-foreground">(event {full.event_id})</span></p>
                                  <pre className="max-h-72 overflow-auto rounded-lg bg-background p-3 text-xs">{JSON.stringify(full.payload, null, 2)}</pre>
                                </div>
                                <div className="min-w-0">
                                  <p className="mb-1 text-xs font-medium">Response {full.response_status ? `(HTTP ${full.response_status})` : ""}</p>
                                  <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-background p-3 text-xs">{full.response_body || full.error || "—"}</pre>
                                  {full.delivered_at && <p className="mt-1 text-xs text-muted-foreground">Delivered {new Date(full.delivered_at).toLocaleString()}</p>}
                                </div>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </div>

        {total > LIMIT && (
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>{total} deliveries · page {page} of {pages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button size="sm" variant="outline" disabled={page >= pages || loading} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
