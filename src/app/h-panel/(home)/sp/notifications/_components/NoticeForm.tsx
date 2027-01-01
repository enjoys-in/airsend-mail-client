"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { NoticeCard } from "@/components/system-notifications/NoticeCard"
import { safeLink, type NoticeLevel, type SystemNotice } from "@/components/system-notifications/notices"
import { NOTICE_LIMITS, type NoticeAdmin, type NoticeAudience, type NoticeInput } from "../_lib/api"

type Scope = "none" | "domain" | "org"

interface FormState {
  title: string
  message: string
  level: NoticeLevel
  audience: NoticeAudience
  scope: Scope
  domain: string
  orgId: string
  linkUrl: string
  linkLabel: string
  startsAt: string
  expiresAt: string
  dismissible: boolean
}

export const LEVEL_OPTIONS: Array<{ value: NoticeLevel; label: string }> = [
  { value: "info", label: "Information" },
  { value: "success", label: "Good news" },
  { value: "warning", label: "Warning" },
  { value: "critical", label: "Critical (can't be dismissed)" },
]

export const AUDIENCE_LABEL: Record<NoticeAudience, string> = {
  all: "Everyone",
  webmail: "Webmail users",
  admins: "h-panel admins",
}

/** A datetime-local value (this device's time, to the minute) for an ISO time. */
function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const fromLocalInput = (value: string): string | null => {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

function initialState(notice: NoticeAdmin | null): FormState {
  return {
    title: notice?.title ?? "",
    message: notice?.message ?? "",
    level: notice?.level ?? "info",
    audience: notice?.audience ?? "all",
    scope: notice?.scope_domain ? "domain" : notice?.scope_org_id != null ? "org" : "none",
    domain: notice?.scope_domain ?? "",
    orgId: notice?.scope_org_id != null ? String(notice.scope_org_id) : "",
    linkUrl: notice?.link_url ?? "",
    linkLabel: notice?.link_label ?? "",
    startsAt: toLocalInput(notice?.starts_at),
    expiresAt: toLocalInput(notice?.expires_at),
    dismissible: notice ? notice.dismissible : true,
  }
}

/** What is wrong with the form (the API checks the same and answers with its own message). */
function problems(f: FormState): string | null {
  if (!f.title.trim()) return "Give the notification a title."
  if (f.title.trim().length > NOTICE_LIMITS.title) return `The title can be at most ${NOTICE_LIMITS.title} characters.`
  if (!f.message.trim()) return "Write the message."
  if (f.message.trim().length > NOTICE_LIMITS.message) return `The message can be at most ${NOTICE_LIMITS.message} characters.`
  if (f.linkUrl.trim() && !safeLink(f.linkUrl.trim())) return "The link must be a full address starting with http:// or https://."
  if (f.linkLabel.trim().length > NOTICE_LIMITS.linkLabel) return `The link text can be at most ${NOTICE_LIMITS.linkLabel} characters.`
  if (f.scope === "domain" && !f.domain.trim()) return "Enter the domain, or choose to send it to everyone in the audience."
  if (f.scope === "org" && !/^\d+$/.test(f.orgId.trim())) return "Enter the organization's id (a number)."
  const starts = fromLocalInput(f.startsAt)
  const ends = fromLocalInput(f.expiresAt)
  if (ends && Date.parse(ends) <= (starts ? Date.parse(starts) : Date.now())) return "The end must be after the start."
  return null
}

function toInput(f: FormState): NoticeInput {
  return {
    title: f.title.trim(),
    message: f.message.trim(),
    level: f.level,
    link_url: f.linkUrl.trim() || null,
    link_label: f.linkUrl.trim() ? f.linkLabel.trim() || null : null,
    audience: f.audience,
    scope_domain: f.scope === "domain" ? f.domain.trim().toLowerCase() : null,
    scope_org_id: f.scope === "org" ? Number(f.orgId.trim()) : null,
    starts_at: fromLocalInput(f.startsAt),
    expires_at: fromLocalInput(f.expiresAt),
    dismissible: f.level === "critical" ? false : f.dismissible,
  }
}

/**
 * Write or change a notification: text, level, who gets it (audience, optionally one domain or organization), when
 * (empty start: now; empty end: until ended), an optional link and whether people can close it. A live preview shows it
 * as people will see it.
 */
export function NoticeForm({
  open,
  notice,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  /** null: a new one. */
  notice: NoticeAdmin | null
  onOpenChange: (open: boolean) => void
  /** A new one: every field. A change: only the fields that changed (an ended notice keeps its past end). */
  onSubmit: (input: Partial<NoticeInput>) => Promise<void>
}) {
  const [form, setForm] = useState<FormState>(() => initialState(notice))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (open) {
      setForm(initialState(notice))
      setError(null)
      setTouched(false)
    }
  }, [open, notice])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))
  const problem = problems(form)

  const preview: SystemNotice = useMemo(() => {
    const input = toInput(form)
    return {
      id: "preview",
      title: input.title || "Title",
      message: input.message || "The message people will read.",
      level: input.level,
      link_url: safeLink(input.link_url),
      link_label: input.link_label,
      starts_at: new Date().toISOString(),
      expires_at: null,
      dismissible: input.dismissible,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
  }, [form])

  const submit = async () => {
    setTouched(true)
    if (problem) return
    setSaving(true)
    setError(null)
    try {
      const input = toInput(form)
      if (notice) {
        const before = toInput(initialState(notice))
        const changed = Object.fromEntries(
          (Object.keys(input) as Array<keyof NoticeInput>)
            .filter((key) => JSON.stringify(input[key]) !== JSON.stringify(before[key]))
            .map((key) => [key, input[key]]),
        ) as Partial<NoticeInput>
        if (Object.keys(changed).length) await onSubmit(changed)
      } else {
        await onSubmit(input)
      }
      onOpenChange(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the notification")
    } finally {
      setSaving(false)
    }
  }

  const critical = form.level === "critical"

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="sm:max-w-2xl max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{notice ? "Edit notification" : "New notification"}</DialogTitle>
          <DialogDescription>
            {notice
              ? "Changes reach everyone who sees it at once. Who already dismissed it keeps it closed."
              : "It appears at once (or at its start) in the banner and the Notifications menu of everyone it is for. Whoever is offline sees it next time."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="notice-title">Title</Label>
              <span className="text-[11px] tabular-nums text-muted-foreground">{form.title.trim().length}/{NOTICE_LIMITS.title}</span>
            </div>
            <Input id="notice-title" value={form.title} maxLength={NOTICE_LIMITS.title + 20} onChange={(e) => set("title", e.target.value)}
              placeholder="Scheduled maintenance tonight" />
          </div>

          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="notice-message">Message</Label>
              <span className="text-[11px] tabular-nums text-muted-foreground">{form.message.trim().length}/{NOTICE_LIMITS.message}</span>
            </div>
            <Textarea id="notice-message" rows={4} value={form.message} onChange={(e) => set("message", e.target.value)}
              placeholder="Plain text. Line breaks are kept; HTML is shown as text." />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Level</Label>
              <Select value={form.level} onValueChange={(v) => set("level", v as NoticeLevel)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {LEVEL_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Who sees it</Label>
              <Select value={form.audience} onValueChange={(v) => set("audience", v as NoticeAudience)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Everyone (webmail and h-panel)</SelectItem>
                  <SelectItem value="webmail">Webmail users only</SelectItem>
                  <SelectItem value="admins">h-panel admins only</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Limit to</Label>
              <Select value={form.scope} onValueChange={(v) => set("scope", v as Scope)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No limit</SelectItem>
                  <SelectItem value="domain">One domain</SelectItem>
                  <SelectItem value="org">One organization</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.scope === "domain" && (
              <div className="grid gap-1.5">
                <Label htmlFor="notice-domain">Domain</Label>
                <Input id="notice-domain" value={form.domain} onChange={(e) => set("domain", e.target.value)} placeholder="example.com" />
                <p className="text-[11px] text-muted-foreground">Its mailboxes, and the admin who owns it.</p>
              </div>
            )}
            {form.scope === "org" && (
              <div className="grid gap-1.5">
                <Label htmlFor="notice-org">Organization id</Label>
                <Input id="notice-org" inputMode="numeric" value={form.orgId} onChange={(e) => set("orgId", e.target.value)} placeholder="42" />
                <p className="text-[11px] text-muted-foreground">Mailboxes of its domains, and its admin (the id is on the tenant&apos;s page).</p>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
            <div className="grid gap-1.5">
              <Label htmlFor="notice-link">Link (optional)</Label>
              <Input id="notice-link" type="url" value={form.linkUrl} onChange={(e) => set("linkUrl", e.target.value)} placeholder="https://status.airsend.in" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="notice-link-label">Link text</Label>
              <Input id="notice-link-label" value={form.linkLabel} maxLength={NOTICE_LIMITS.linkLabel + 10} disabled={!form.linkUrl.trim()}
                onChange={(e) => set("linkLabel", e.target.value)} placeholder="Learn more" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="notice-start">Starts</Label>
              <Input id="notice-start" type="datetime-local" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} />
              <p className="text-[11px] text-muted-foreground">{form.startsAt ? "Shown from then, without a reload." : "Empty: now."}</p>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="notice-end">Ends</Label>
              <Input id="notice-end" type="datetime-local" value={form.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} />
              <p className="text-[11px] text-muted-foreground">{form.expiresAt ? "Hidden from then." : "Empty: until you end it."}</p>
            </div>
          </div>

          <div className="flex items-start justify-between gap-4 rounded-xl border border-border/70 px-4 py-3">
            <div>
              <Label htmlFor="notice-dismissible">People can dismiss it</Label>
              <p className="text-xs text-muted-foreground">
                {critical ? "A critical notification stays until it ends." : "A dismissal follows the person to all their devices."}
              </p>
            </div>
            <Switch id="notice-dismissible" checked={!critical && form.dismissible} disabled={critical}
              onCheckedChange={(v) => set("dismissible", v)} />
          </div>

          <div className="grid gap-1.5">
            <Label>Preview</Label>
            <NoticeCard notice={preview} className="pointer-events-none" />
          </div>

          {(touched && problem) || error ? (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">{error || problem}</p>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? "Saving…" : notice ? "Save changes" : form.startsAt && Date.parse(fromLocalInput(form.startsAt) ?? "") > Date.now() ? "Schedule" : "Send now"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
