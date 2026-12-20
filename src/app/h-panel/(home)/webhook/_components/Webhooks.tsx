"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import moment from "moment"
import { AlertTriangle, Copy, KeyRound, ListChecks, MoreHorizontal, Pencil, Plus, RefreshCw, Send, Trash2, Webhook } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/components/ui/use-toast"
import { EmptyState, PageHeader, PageShell, Pill, Section, Stat, StatGrid } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import { errorMessage, WebhookEndpoint, WebhookEventsMeta } from "./types"
import { WebhookForm } from "./WebhookForm"
import { DeliveriesSheet } from "./DeliveriesSheet"

const ALL = "__all__"

export function Webhooks({ initial, meta, accounts }: { initial: WebhookEndpoint[]; meta: WebhookEventsMeta; accounts: string[] }) {
  const { toast } = useToast()
  const [items, setItems] = useState(initial)
  // fresh list from the cache/API (after a background refresh or a write) replaces the local copy
  useEffect(() => setItems(initial), [initial])
  const [accountFilter, setAccountFilter] = useState<string>(ALL)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<WebhookEndpoint | null>(null)
  const [secret, setSecret] = useState<{ title: string; value: string } | null>(null)
  const [confirm, setConfirm] = useState<{ kind: "delete" | "rotate"; item: WebhookEndpoint } | null>(null)
  const [deliveriesFor, setDeliveriesFor] = useState<WebhookEndpoint | null>(null)

  const visible = useMemo(
    () => (accountFilter === ALL ? items : items.filter((i) => i.account === accountFilter)),
    [items, accountFilter],
  )
  const autoDisabled = items.filter((i) => !i.is_active && i.disabled_reason).length
  const accountOptions = useMemo(() => Array.from(new Set([...accounts, ...items.map((i) => i.account)])).sort(), [accounts, items])

  const upsert = (endpoint: WebhookEndpoint) =>
    setItems((prev) => (prev.some((i) => i.id === endpoint.id) ? prev.map((i) => (i.id === endpoint.id ? endpoint : i)) : [endpoint, ...prev]))

  const toggle = useCallback(async (item: WebhookEndpoint, next: boolean) => {
    try {
      const { data } = await API.updateWebhook(item.id, { is_active: next })
      if (!data.success) throw new Error(data.message)
      upsert(data.result)
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not update the webhook") })
    }
  }, [toast])

  const sendTest = useCallback(async (item: WebhookEndpoint) => {
    try {
      const { data } = await API.testWebhook(item.id)
      if (!data.success) throw new Error(data.message)
      toast({ title: "Test event queued", description: "It shows up under Deliveries in a few seconds." })
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not send the test event") })
    }
  }, [toast])

  const reveal = useCallback(async (item: WebhookEndpoint) => {
    try {
      const { data } = await API.revealWebhookSecret(item.id)
      if (!data.success) throw new Error(data.message)
      setSecret({ title: `Signing secret — ${item.name}`, value: data.result.secret })
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not read the secret") })
    }
  }, [toast])

  const runConfirm = useCallback(async () => {
    if (!confirm) return
    const { kind, item } = confirm
    try {
      if (kind === "delete") {
        const { data } = await API.deleteWebhook(item.id)
        if (!data.success) throw new Error(data.message)
        setItems((prev) => prev.filter((i) => i.id !== item.id))
        toast({ title: "Webhook deleted" })
      } else {
        const { data } = await API.rotateWebhookSecret(item.id)
        if (!data.success) throw new Error(data.message)
        setSecret({ title: `New signing secret — ${item.name}`, value: data.result.secret })
      }
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Action failed") })
    } finally {
      setConfirm(null)
    }
  }, [confirm, toast])

  const copy = (value: string) => {
    void navigator.clipboard.writeText(value)
    toast({ title: "Copied" })
  }

  return (
    <PageShell>
      <PageHeader
        title="Webhooks"
        description="Send each mailbox's mail events (received, rejected, sent, bounced, ...) to your HTTPS endpoints as signed JSON."
        actions={
          <Button size="sm" onClick={() => { setEditing(null); setFormOpen(true) }} disabled={accountOptions.length === 0}>
            <Plus className="mr-1.5 h-4 w-4" /> Add webhook
          </Button>
        }
      />

      <StatGrid className="mb-6">
        <Stat label="Webhooks" value={items.length} icon={Webhook} />
        <Stat label="Active" value={items.filter((i) => i.is_active).length} />
        <Stat label="Auto-disabled" value={autoDisabled} hint={autoDisabled ? "too many failed deliveries" : undefined} />
        <Stat label="Mailboxes with webhooks" value={new Set(items.map((i) => i.account)).size} />
      </StatGrid>

      <Section flush className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3">
          <Select value={accountFilter} onValueChange={setAccountFilter}>
            <SelectTrigger className="h-9 w-[280px]" aria-label="Filter by mailbox">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All mailboxes</SelectItem>
              {accountOptions.map((a) => (
                <SelectItem key={a} value={a}>{a}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">Up to 10 webhooks per mailbox.</p>
        </div>

        {visible.length === 0 ? (
          <EmptyState
            icon={Webhook}
            title={items.length === 0 ? "No webhooks yet" : "No webhooks for this mailbox"}
            description={accountOptions.length === 0 ? "Create a mailbox first." : "Add an endpoint to receive this mailbox's mail events."}
            action={accountOptions.length > 0 ? (
              <Button size="sm" variant="outline" onClick={() => { setEditing(null); setFormOpen(true) }}>
                <Plus className="mr-1.5 h-4 w-4" /> Add webhook
              </Button>
            ) : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">Endpoint</TableHead>
                  <TableHead>Mailbox</TableHead>
                  <TableHead>Events</TableHead>
                  <TableHead>Last delivery</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead className="pr-4 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="max-w-[340px] pl-5">
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="truncate font-mono text-xs text-muted-foreground" title={item.url}>{item.url}</p>
                      {item.disabled_reason && !item.is_active && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                          <AlertTriangle className="h-3.5 w-3.5" /> {item.disabled_reason}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">{item.account}</TableCell>
                    <TableCell>
                      {item.events.length === 0 ? (
                        <Pill tone="blue">All events</Pill>
                      ) : (
                        <span title={item.events.join("\n")}><Pill>{item.events.length} event{item.events.length > 1 ? "s" : ""}</Pill></span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.last_delivery_at ? (
                        <span className="flex items-center gap-1.5">
                          <Pill tone={item.last_delivery_status === "success" ? "green" : "red"}>{item.last_delivery_status}</Pill>
                          {moment(item.last_delivery_at).fromNow()}
                        </span>
                      ) : "—"}
                      {item.consecutive_failures > 0 && <span className="block">{item.consecutive_failures} failed in a row</span>}
                    </TableCell>
                    <TableCell>
                      <Switch checked={item.is_active} onCheckedChange={(next) => void toggle(item, next)} aria-label={`${item.is_active ? "Disable" : "Enable"} ${item.name}`} />
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setDeliveriesFor(item)}>
                          <ListChecks className="mr-1.5 h-4 w-4" /> Deliveries
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="More actions">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => void sendTest(item)}><Send className="mr-2 h-4 w-4" /> Send test event</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => { setEditing(item); setFormOpen(true) }}><Pencil className="mr-2 h-4 w-4" /> Edit</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => void reveal(item)}><KeyRound className="mr-2 h-4 w-4" /> Reveal secret</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setConfirm({ kind: "rotate", item })}><RefreshCw className="mr-2 h-4 w-4" /> Rotate secret</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-red-600 focus:text-red-600" onClick={() => setConfirm({ kind: "delete", item })}>
                              <Trash2 className="mr-2 h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Section>

      <SignatureDocs meta={meta} />

      <WebhookForm
        open={formOpen}
        onOpenChange={setFormOpen}
        editing={editing}
        accounts={accountOptions}
        defaultAccount={accountFilter === ALL ? undefined : accountFilter}
        events={meta.events}
        onSaved={(endpoint, newSecret) => {
          upsert(endpoint)
          if (newSecret) setSecret({ title: `Signing secret — ${endpoint.name}`, value: newSecret })
          else toast({ title: "Webhook updated" })
        }}
      />

      <Dialog open={!!secret} onOpenChange={(open) => !open && setSecret(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{secret?.title}</DialogTitle>
            <DialogDescription>Use it to verify the {meta.signature.header} header on every request. Keep it private.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-lg border border-border/70 bg-muted/40 p-3">
            <code className="min-w-0 flex-1 break-all font-mono text-xs">{secret?.value}</code>
            <Button size="icon" variant="ghost" onClick={() => secret && copy(secret.value)} aria-label="Copy secret"><Copy className="h-4 w-4" /></Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setSecret(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.kind === "delete" ? "Delete this webhook?" : "Rotate the signing secret?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "delete"
                ? <>Events will stop going to <b className="font-mono">{confirm.item.url}</b>, and its delivery log is deleted.</>
                : "Requests are signed with the new secret right away. Update your receiver, or signature checks will fail."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void runConfirm()} className={confirm?.kind === "delete" ? "bg-red-600 text-white hover:bg-red-700" : undefined}>
              {confirm?.kind === "delete" ? "Delete" : "Rotate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <DeliveriesSheet endpoint={deliveriesFor} onClose={() => setDeliveriesFor(null)} retentionDays={meta.log_retention_days} />
    </PageShell>
  )
}

/** How requests look and how to verify them, from the API's own metadata. */
function SignatureDocs({ meta }: { meta: WebhookEventsMeta }) {
  const header = meta.signature.header
  const snippet = `import crypto from "node:crypto"

// rawBody: the request body exactly as received (string), before JSON.parse
export function verifyAirsend(rawBody, signatureHeader, secret, toleranceSeconds = ${meta.signature.tolerance_seconds}) {
  const parts = Object.fromEntries(signatureHeader.split(",").map((p) => p.split("=")))
  const t = Number(parts.t)
  if (!t || Math.abs(Date.now() / 1000 - t) > toleranceSeconds) return false
  const expected = crypto.createHmac("sha256", secret).update(\`\${t}.\${rawBody}\`).digest("hex")
  return parts.v1?.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(parts.v1, "hex"), Buffer.from(expected, "hex"))
}

// Express: app.post("/hooks/airsend", express.text({ type: "application/json" }), (req, res) => {
//   if (!verifyAirsend(req.body, req.get("${header}"), process.env.AIRSEND_WEBHOOK_SECRET)) return res.sendStatus(401)
//   const event = JSON.parse(req.body)   // event.event, event.user_email, event.raw (base64) ...
//   res.sendStatus(200)
// })`
  return (
    <Section title="Receiving events" description="What we send, how we sign it, and how retries work.">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="space-y-4 text-sm">
          <div>
            <p className="text-xs font-medium">Request</p>
            <p className="text-xs text-muted-foreground">
              POST, JSON body, headers {[header, ...meta.headers].map((h, i) => (
                <span key={h}>{i > 0 && ", "}<code className="font-mono">{h}</code></span>
              ))}. Answer any 2xx within 10 seconds.
            </p>
          </div>
          <div>
            <p className="text-xs font-medium">Signature</p>
            <p className="text-xs text-muted-foreground"><code className="font-mono">{header}: {meta.signature.format}</code>. Reject timestamps older than {meta.signature.tolerance_seconds / 60} minutes.</p>
          </div>
          {meta.raw_message && (
            <div>
              <p className="text-xs font-medium">Raw message</p>
              <p className="text-xs text-muted-foreground">
                <code className="font-mono">{meta.raw_message.events.join(", ")}</code> carries the message as received in <code className="font-mono">{meta.raw_message.field}</code> ({meta.raw_message.encoding}), not parsed by us.
              </p>
            </div>
          )}
          <div>
            <p className="text-xs font-medium">Retries</p>
            <p className="text-xs text-muted-foreground">
              Up to {meta.retries.max_retries} retries after {meta.retries.base_delays_seconds.map((s) => (s >= 60 ? `${s / 60} min` : `${s} s`)).join(", ")} ({meta.retries.jitter}). Deliveries are kept {meta.log_retention_days} days; failed ones can be redelivered from Deliveries.
            </p>
          </div>
          <div>
            <p className="text-xs font-medium">Events</p>
            <ul className="mt-1 space-y-1">
              {meta.events.map((e) => (
                <li key={e.event} className="text-xs text-muted-foreground"><code className="font-mono text-foreground">{e.event}</code> — {e.description}</li>
              ))}
            </ul>
          </div>
        </div>
        <pre className="max-h-[460px] overflow-auto rounded-lg bg-muted/50 p-4 text-xs leading-relaxed">{snippet}</pre>
      </div>
    </Section>
  )
}
