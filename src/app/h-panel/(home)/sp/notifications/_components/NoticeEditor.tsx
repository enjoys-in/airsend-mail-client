"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { BellRing, Code2, Globe, Type } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/components/ui/use-toast"
import { FormActions, PageHeader, PageShell, Panel, Section } from "@/components/h-panel/kit"
import { NoticeItems, NoticeStrip } from "@/components/system-notifications/SystemNotices"
import { safeLink, type NoticeFormat, type NoticeLevel, type SystemNotice } from "@/components/system-notifications/notices"
import { NOTICE_LIMITS, noticesAdminApi, type DomainOption, type NoticeAdmin, type NoticeAudience, type NoticeInput, type NoticeKind } from "../_lib/api"
import { DomainPicker, OrgPicker, PeoplePicker, type PersonChip } from "./TargetPickers"

/** The list of notifications, where the editor goes back to. */
export const NOTICES_HREF = "/h-panel/sp/notifications"

/** Who a broadcast reaches, said the same way everywhere. */
export const BROADCAST_REACH = "Sent to the browsers of signed-in users who allowed notifications"

type Scope = "none" | "domain" | "org"

interface FormState {
  kind: NoticeKind
  title: string
  message: string
  format: NoticeFormat
  level: NoticeLevel
  audience: NoticeAudience
  /** Specific people (audience "users"): what is saved is their emails. */
  targets: PersonChip[]
  scope: Scope
  domain: string
  /** The chosen domain's owner and organization, for its label (not saved). */
  domainInfo: DomainOption | null
  orgId: string
  /** The chosen organization's name, for its label (not saved). */
  orgName: string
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
  users: "Specific people",
}

const KINDS: Array<{ value: NoticeKind; title: string; description: string; icon: typeof BellRing }> = [
  {
    value: "persisted",
    title: "Notification",
    description: "In the strip under the top bar and the Notifications menu of the people you pick, until they dismiss it or it ends.",
    icon: BellRing,
  },
  {
    value: "broadcast",
    title: "Browser push",
    description: `A one-off notification from the browser. ${BROADCAST_REACH}. Not kept in any menu; plain text.`,
    icon: Globe,
  },
]

/** The chosen people's emails, lower-cased, without repeats. */
function targetEmails(targets: PersonChip[]): string[] {
  return [...new Set(targets.map((t) => t.email.trim().toLowerCase()).filter(Boolean))]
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
    kind: notice?.kind ?? "persisted",
    title: notice?.title ?? "",
    message: notice?.message ?? "",
    format: notice?.format ?? "text",
    level: notice?.level ?? "info",
    audience: notice?.audience ?? "all",
    // What each email is (tenant, mailbox) is looked up by the picker
    targets: (notice?.target_emails ?? []).map((email) => ({ email, name: null, kinds: null })),
    scope: notice?.scope_domain ? "domain" : notice?.scope_org_id != null ? "org" : "none",
    domain: notice?.scope_domain ?? "",
    domainInfo: null,
    orgId: notice?.scope_org_id != null ? String(notice.scope_org_id) : "",
    orgName: notice?.scope_org_name ?? "",
    linkUrl: notice?.link_url ?? "",
    linkLabel: notice?.link_label ?? "",
    startsAt: toLocalInput(notice?.starts_at),
    expiresAt: toLocalInput(notice?.expires_at),
    dismissible: notice ? notice.dismissible : true,
  }
}

const isBroadcast = (f: FormState) => f.kind === "broadcast"
const formatOf = (f: FormState): NoticeFormat => (isBroadcast(f) ? "text" : f.format)
const messageLimit = (format: NoticeFormat) => (format === "html" ? NOTICE_LIMITS.html : NOTICE_LIMITS.message)

/** What is wrong with the form (the API checks the same and answers with its own message). */
function problems(f: FormState): string | null {
  if (!f.title.trim()) return "Give the notification a title."
  if (f.title.trim().length > NOTICE_LIMITS.title) return `The title can be at most ${NOTICE_LIMITS.title} characters.`
  if (!f.message.trim()) return "Write the message."
  const format = formatOf(f)
  const limit = messageLimit(format)
  if (f.message.trim().length > limit) {
    return `The message can be at most ${limit.toLocaleString()} characters${format === "html" ? " of HTML" : ""}.`
  }
  if (f.linkUrl.trim() && !safeLink(f.linkUrl.trim())) return "The link must be a full address starting with http:// or https://."
  if (f.linkLabel.trim().length > NOTICE_LIMITS.linkLabel) return `The link text can be at most ${NOTICE_LIMITS.linkLabel} characters.`
  if (isBroadcast(f)) return null
  if (f.audience === "users") {
    const targets = targetEmails(f.targets)
    if (!targets.length) return "Add at least one person (a tenant or a mailbox)."
    const gone = f.targets.find((t) => t.kinds !== null && t.kinds.length === 0)
    if (gone) return `${gone.email} is not on AirSend any more: remove it.`
    if (targets.length > NOTICE_LIMITS.targets) return `Name at most ${NOTICE_LIMITS.targets} people.`
  } else {
    if (f.scope === "domain" && !f.domain.trim()) return "Choose the domain, or choose to send it to everyone in the audience."
    if (f.scope === "org" && !/^\d+$/.test(f.orgId.trim())) return "Choose the organization, or choose to send it to everyone in the audience."
  }
  const starts = fromLocalInput(f.startsAt)
  const ends = fromLocalInput(f.expiresAt)
  if (ends && Date.parse(ends) <= (starts ? Date.parse(starts) : Date.now())) return "The end must be after the start."
  return null
}

function toInput(f: FormState): NoticeInput {
  const broadcast = isBroadcast(f)
  const users = !broadcast && f.audience === "users"
  return {
    kind: f.kind,
    title: f.title.trim(),
    message: f.message.trim(),
    format: formatOf(f),
    level: f.level,
    link_url: f.linkUrl.trim() || null,
    link_label: f.linkUrl.trim() ? f.linkLabel.trim() || null : null,
    audience: broadcast ? "all" : f.audience,
    target_emails: users ? targetEmails(f.targets) : null,
    scope_domain: !broadcast && !users && f.scope === "domain" ? f.domain.trim().toLowerCase() : null,
    scope_org_id: !broadcast && !users && f.scope === "org" ? Number(f.orgId.trim()) : null,
    starts_at: fromLocalInput(f.startsAt),
    expires_at: broadcast ? null : fromLocalInput(f.expiresAt),
    dismissible: f.level === "critical" ? false : f.dismissible,
  }
}

/**
 * A change: only the fields that changed (never the kind, which the API keeps). A new format always goes with the
 * message, read in that format.
 */
function changedFields(input: NoticeInput, before: NoticeInput): Partial<NoticeInput> {
  const changed = Object.fromEntries(
    (Object.keys(input) as Array<keyof NoticeInput>)
      .filter((key) => key !== "kind" && JSON.stringify(input[key]) !== JSON.stringify(before[key]))
      .map((key) => [key, input[key]]),
  ) as Partial<NoticeInput>
  if ("format" in changed) changed.message = input.message
  return changed
}

const noop = () => {}

/** How a browser shows the push (roughly: each browser and system draws its own). */
function BrowserPushPreview({ title, body, link }: { title: string; body: string; link: string | null }) {
  // The browser names the site that sent it (known only in the browser: the server renders "AirSend")
  const [site, setSite] = useState("AirSend")
  useEffect(() => setSite(window.location.host), [])
  return (
    <div className="flex gap-3 rounded-xl border border-border/70 bg-background p-3 shadow-sm">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/favicon.png" alt="" className="size-9 shrink-0 rounded-md" />
      <div className="min-w-0 flex-1 text-xs">
        <p className="truncate font-semibold text-foreground">{title}</p>
        <p className="line-clamp-3 whitespace-pre-line break-words text-muted-foreground">{body}</p>
        <p className="mt-1 truncate text-[11px] text-muted-foreground/80">
          {site}{link ? ` · opens ${link}` : ""}
        </p>
      </div>
    </div>
  )
}

/**
 * The super admin's editor for one notification, a page of its own (/h-panel/sp/notifications/new, /…/[id]). Two kinds:
 *
 *  - Notification (persisted): the message (plain text or HTML), its level, who gets it (everyone, webmail users or
 *    h-panel admins, optionally one domain or organization, or specific people by email), when (empty start: now; empty
 *    end: until ended), an optional link and whether people can close it.
 *  - Browser push (broadcast): a one-off browser notification to the browsers of signed-in users who allowed
 *    notifications: title, plain-text body, optional link opened on click, now or at a time.
 *
 * Beside it (below it on narrow screens) a live preview: the real strip and Notifications-menu components, or a
 * browser notification. A change sends only what changed; after saving it goes back to the list.
 */
export function NoticeEditor({ notice }: { notice: NoticeAdmin | null }) {
  const router = useRouter()
  const { toast } = useToast()
  const [form, setForm] = useState<FormState>(() => initialState(notice))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [touched, setTouched] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))
  const problem = problems(form)
  const broadcast = isBroadcast(form)
  const critical = form.level === "critical"
  const html = formatOf(form) === "html"
  const limit = messageLimit(formatOf(form))
  const users = form.audience === "users"
  const later = Boolean(form.startsAt) && Date.parse(fromLocalInput(form.startsAt) ?? "") > Date.now()

  const preview: SystemNotice = useMemo(() => {
    const input = toInput(form)
    const now = new Date().toISOString()
    return {
      id: "preview",
      title: input.title || "Title",
      message: input.message || (input.format === "html" ? "<p>The message people will read.</p>" : "The message people will read."),
      format: input.format,
      level: input.level,
      link_url: safeLink(input.link_url),
      link_label: input.link_label,
      starts_at: now,
      expires_at: null,
      dismissible: input.dismissible,
      created_at: now,
      updated_at: now,
    }
  }, [form])

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      const input = toInput(form)
      if (notice) {
        const changed = changedFields(input, toInput(initialState(notice)))
        if (Object.keys(changed).length) {
          const saved = await noticesAdminApi.update(notice.id, changed)
          toast({ title: saved.status === "sent" ? "Broadcast sent" : "Notification updated" })
        }
      } else {
        const created = await noticesAdminApi.create(input)
        if (created.kind === "broadcast" && created.status === "sent") {
          const d = created.delivery
          toast({ title: "Broadcast sent", description: d ? `Reached ${d.sent} of ${d.targeted} browsers.` : undefined })
        } else {
          toast({ title: created.status === "scheduled" ? (broadcast ? "Broadcast scheduled" : "Notification scheduled") : "Notification sent" })
        }
      }
      router.push(NOTICES_HREF)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the notification")
      setSaving(false)
    }
  }

  const submit = () => {
    setTouched(true)
    if (problem) return
    // A browser push can't be called back: say so before it goes
    if (broadcast && !later) setConfirming(true)
    else void save()
  }

  const primaryLabel = saving
    ? "Saving…"
    : notice
      ? "Save changes"
      : later
        ? "Schedule"
        : broadcast
          ? "Send to browsers"
          : "Send now"

  return (
    <PageShell>
      <PageHeader
        back={{ href: NOTICES_HREF, label: "Notifications" }}
        title={notice ? (broadcast ? "Edit browser push" : "Edit notification") : "New notification"}
        description={
          notice
            ? broadcast
              ? "It has not been sent yet: it goes out at its start."
              : "Changes reach everyone who sees it at once. Who already dismissed it keeps it closed."
            : "A notification in the webmail and h-panel, or a one-off push to people's browsers."
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-5">
          <Section title="Kind" description={notice ? "The kind of a notification can't be changed." : undefined}>
            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Kind">
              {KINDS.map((k) => {
                const selected = form.kind === k.value
                const Icon = k.icon
                return (
                  <button
                    key={k.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={Boolean(notice) && !selected}
                    onClick={() => !notice && set("kind", k.value)}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-4 text-left transition-colors",
                      selected ? "border-primary bg-primary/5" : "border-border/70 hover:bg-muted/50",
                      notice && !selected && "cursor-not-allowed opacity-50",
                    )}
                  >
                    <Icon className={cn("mt-0.5 size-4 shrink-0", selected ? "text-primary" : "text-muted-foreground")} />
                    <span>
                      <span className="block text-sm font-medium">{k.title}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{k.description}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          </Section>

          <Section title="Message">
            <div className="grid gap-4">
              <div className="grid gap-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="notice-title">Title</Label>
                  <span className="text-[11px] tabular-nums text-muted-foreground">{form.title.trim().length}/{NOTICE_LIMITS.title}</span>
                </div>
                <Input id="notice-title" value={form.title} maxLength={NOTICE_LIMITS.title + 20} onChange={(e) => set("title", e.target.value)}
                  placeholder={broadcast ? "AirSend 3.0 is here" : "Scheduled maintenance tonight"} />
              </div>

              <div className="grid gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="notice-message">Message</Label>
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {form.message.trim().length.toLocaleString()}/{limit.toLocaleString()}
                    </span>
                    {!broadcast && (
                      <ToggleGroup
                        type="single"
                        variant="outline"
                        size="sm"
                        value={form.format}
                        onValueChange={(v) => v && set("format", v as NoticeFormat)}
                        aria-label="Message format"
                      >
                        <ToggleGroupItem value="text" className="h-7 gap-1.5 px-2.5 text-xs" aria-label="Plain text">
                          <Type className="size-3.5" /> Plain text
                        </ToggleGroupItem>
                        <ToggleGroupItem value="html" className="h-7 gap-1.5 px-2.5 text-xs" aria-label="HTML">
                          <Code2 className="size-3.5" /> HTML
                        </ToggleGroupItem>
                      </ToggleGroup>
                    )}
                  </div>
                </div>
                <Textarea
                  id="notice-message"
                  rows={html ? 12 : 5}
                  value={form.message}
                  onChange={(e) => set("message", e.target.value)}
                  spellCheck={!html}
                  className={html ? "font-mono text-xs leading-5" : undefined}
                  placeholder={
                    html
                      ? "<p>Mail may be <strong>slow</strong> tonight between 22:00 and 23:00.</p>\n<ul>\n  <li>Sending is queued</li>\n  <li>Nothing is lost</li>\n</ul>"
                      : broadcast
                        ? "What the browser notification says. Plain text."
                        : "Plain text. Line breaks are kept; HTML is shown as text."
                  }
                />
                <p className="text-[11px] text-muted-foreground">
                  {broadcast
                    ? "Plain text: browser notifications show no formatting. Browsers shorten long messages."
                    : html
                      ? "Formatting, lists, headings, links (http, https, mailto; they open in a new tab) and https images. Scripts, frames, forms, event handlers and other styles are removed when it is saved. Long messages are shortened with “Show more”."
                      : "Shown exactly as written: line breaks kept, tags shown as text."}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
                <div className="grid gap-1.5">
                  <Label htmlFor="notice-link">{broadcast ? "Opens on click (optional)" : "Link (optional)"}</Label>
                  <Input id="notice-link" type="url" value={form.linkUrl} onChange={(e) => set("linkUrl", e.target.value)} placeholder="https://status.airsend.in" />
                </div>
                {!broadcast && (
                  <div className="grid gap-1.5">
                    <Label htmlFor="notice-link-label">Link text</Label>
                    <Input id="notice-link-label" value={form.linkLabel} maxLength={NOTICE_LIMITS.linkLabel + 10} disabled={!form.linkUrl.trim()}
                      onChange={(e) => set("linkLabel", e.target.value)} placeholder="Learn more" />
                  </div>
                )}
              </div>
            </div>
          </Section>

          {broadcast ? (
            <Section title="Who and when" description={`${BROADCAST_REACH}. Visitors who never signed in get nothing.`}>
              <div className="grid gap-1.5 sm:max-w-xs">
                <Label htmlFor="notice-start">Send at</Label>
                <Input id="notice-start" type="datetime-local" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} />
                <p className="text-[11px] text-muted-foreground">
                  {form.startsAt ? "Sent within a minute of then. Until it goes you can change or cancel it." : "Empty: now, once you confirm."}
                </p>
              </div>
            </Section>
          ) : (
            <Section title="Who and when">
              <div className="grid gap-4">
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
                        <SelectItem value="users">Specific people</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {users ? (
                  <div className="grid gap-1.5">
                    <Label htmlFor="notice-targets">People</Label>
                    <PeoplePicker id="notice-targets" value={form.targets} onChange={(targets) => set("targets", targets)} />
                    <p className="text-[11px] text-muted-foreground">
                      Tenants (h-panel admins) see it in h-panel, mailboxes in the webmail; only they see it. Paste a list of emails to add them all.
                    </p>
                  </div>
                ) : (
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
                        <DomainPicker id="notice-domain" value={form.domain} selected={form.domainInfo}
                          onChange={(domain, info) => setForm((f) => ({ ...f, domain, domainInfo: info }))} />
                        <p className="text-[11px] text-muted-foreground">Its mailboxes, and the admin who owns it.</p>
                      </div>
                    )}
                    {form.scope === "org" && (
                      <div className="grid gap-1.5">
                        <Label htmlFor="notice-org">Organization</Label>
                        <OrgPicker id="notice-org" value={form.orgId} name={form.orgName}
                          onChange={(orgId, orgName) => setForm((f) => ({ ...f, orgId, orgName }))} />
                        <p className="text-[11px] text-muted-foreground">Mailboxes of its domains, and its admin.</p>
                      </div>
                    )}
                  </div>
                )}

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
              </div>
            </Section>
          )}

          {(touched && problem) || error ? (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">{error || problem}</p>
          ) : null}

          <FormActions>
            <Button variant="outline" asChild disabled={saving}>
              <Link href={NOTICES_HREF}>Cancel</Link>
            </Button>
            <Button onClick={submit} disabled={saving}>{primaryLabel}</Button>
          </FormActions>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-20">
          <Panel className="space-y-5 p-5">
            <div>
              <h2 className="text-sm font-medium">Preview</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">As people will see it, updated as you type.</p>
            </div>
            {broadcast ? (
              <div className="space-y-2">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Browser notification</p>
                <BrowserPushPreview title={preview.title} body={preview.message} link={preview.link_url} />
                <p className="text-[11px] text-muted-foreground">{BROADCAST_REACH}. It is not added to anyone&apos;s Notifications menu.</p>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Under the top bar</p>
                  <div className="overflow-hidden rounded-xl border border-border/70 bg-background pb-2">
                    <div className="h-6 border-b border-border/50 bg-muted/40" aria-hidden />
                    <NoticeStrip notices={[preview]} onDismiss={noop} />
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">In the Notifications menu</p>
                  <div className="w-full max-w-80 overflow-hidden rounded-xl border border-border/50 bg-popover text-popover-foreground shadow-sm">
                    <div className="border-b border-border/40 px-4 py-3">
                      <h3 className="text-sm font-semibold">Notifications</h3>
                    </div>
                    <NoticeItems notices={[preview]} onDismiss={noop} />
                  </div>
                </div>
              </>
            )}
          </Panel>
        </aside>
      </div>

      <AlertDialog open={confirming} onOpenChange={(o) => !o && !saving && setConfirming(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send &ldquo;{form.title.trim()}&rdquo; to browsers now?</AlertDialogTitle>
            <AlertDialogDescription>
              {BROADCAST_REACH}. A browser notification can&apos;t be called back once it is sent.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Not yet</AlertDialogCancel>
            <AlertDialogAction
              disabled={saving}
              onClick={(e) => {
                e.preventDefault()
                void save().finally(() => setConfirming(false))
              }}
            >
              {saving ? "Sending…" : "Send"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageShell>
  )
}
