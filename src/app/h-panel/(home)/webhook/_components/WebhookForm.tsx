"use client"

import { useEffect, useMemo, useState } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { API } from "@/lib/api/handler"
import { errorMessage, WebhookEndpoint, WebhookEventsMeta } from "./types"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Edit this endpoint; create a new one when absent. */
  editing?: WebhookEndpoint | null
  accounts: string[]
  defaultAccount?: string
  events: WebhookEventsMeta["events"]
  onSaved: (endpoint: WebhookEndpoint, secret?: string) => void
}

const GROUPS = [
  { key: "incoming.", title: "Incoming (port 25)" },
  { key: "outgoing.", title: "Outgoing" },
] as const

export function WebhookForm({ open, onOpenChange, editing, accounts, defaultAccount, events, onSaved }: Props) {
  const [account, setAccount] = useState("")
  const [name, setName] = useState("")
  const [url, setUrl] = useState("")
  const [description, setDescription] = useState("")
  const [mode, setMode] = useState<"all" | "selected">("all")
  const [selected, setSelected] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open) return
    setAccount(editing?.account ?? defaultAccount ?? accounts[0] ?? "")
    setName(editing?.name ?? "")
    setUrl(editing?.url ?? "")
    setDescription(editing?.description ?? "")
    setMode(editing && editing.events.length > 0 ? "selected" : "all")
    setSelected(editing?.events ?? [])
    setError("")
  }, [open, editing, defaultAccount, accounts])

  const grouped = useMemo(
    () => GROUPS.map((g) => ({ ...g, items: events.filter((e) => e.event.startsWith(g.key)) })).filter((g) => g.items.length),
    [events],
  )

  const valid = account && name.trim() && /^https?:\/\//i.test(url.trim()) && (mode === "all" || selected.length > 0)

  const submit = async () => {
    setSaving(true)
    setError("")
    const payload = {
      name: name.trim(),
      url: url.trim(),
      events: mode === "all" ? [] : selected,
      description: description.trim() || undefined,
    }
    try {
      const { data } = editing
        ? await API.updateWebhook(editing.id, { ...payload, description: payload.description ?? null })
        : await API.createWebhook({ account, ...payload })
      if (!data.success) throw new Error(data.message)
      const { secret, ...endpoint } = data.result
      onSaved(endpoint as WebhookEndpoint, secret)
      onOpenChange(false)
    } catch (err) {
      setError(errorMessage(err, "Could not save the webhook"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit webhook" : "Add webhook"}</DialogTitle>
          <DialogDescription>
            We POST each event as signed JSON to your HTTPS URL, and retry with backoff when it does not answer 2xx.
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (valid) void submit()
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="wh-account">Mailbox</Label>
            <Select value={account} onValueChange={setAccount} disabled={!!editing || saving}>
              <SelectTrigger id="wh-account" className="h-9">
                <SelectValue placeholder="Choose a mailbox" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((a) => (
                  <SelectItem key={a} value={a}>{a}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Events of this mailbox (including its wildcard subdomain addresses) are sent here.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="wh-name">Name</Label>
              <Input id="wh-name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} placeholder="CRM sync" disabled={saving} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wh-url">Endpoint URL</Label>
              <Input id="wh-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/hooks/airsend" className="font-mono text-sm" disabled={saving} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Events</Label>
            <RadioGroup value={mode} onValueChange={(v) => setMode(v as "all" | "selected")} className="flex gap-5">
              <label className="flex items-center gap-2 text-sm">
                <RadioGroupItem value="all" /> All events
              </label>
              <label className="flex items-center gap-2 text-sm">
                <RadioGroupItem value="selected" /> Selected events
              </label>
            </RadioGroup>
            {mode === "selected" && (
              <div className="space-y-3 rounded-lg border border-border/70 p-3">
                {grouped.map((group) => (
                  <div key={group.key} className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">{group.title}</p>
                    {group.items.map((item) => (
                      <label key={item.event} className="flex items-start gap-2.5">
                        <Checkbox
                          className="mt-0.5"
                          checked={selected.includes(item.event)}
                          onCheckedChange={(checked) =>
                            setSelected((prev) => (checked ? [...prev, item.event] : prev.filter((e) => e !== item.event)))
                          }
                        />
                        <span className="min-w-0">
                          <code className="font-mono text-xs">{item.event}</code>
                          <span className="block text-xs text-muted-foreground">{item.description}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wh-desc">Description <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Textarea id="wh-desc" value={description} maxLength={500} rows={2} onChange={(e) => setDescription(e.target.value)} disabled={saving} />
          </div>

          {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={!valid || saving}>
              {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {editing ? "Save changes" : "Add webhook"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
