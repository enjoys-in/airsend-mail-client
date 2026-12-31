"use client"

import { RotateCcw, TriangleAlert } from "lucide-react"
import { type ReactNode, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"
import { Pill, RowsSkeleton, Section } from "@/components/h-panel/kit"

/**
 * The IMAP server's settings (airsend-imap-server, connector.Settings / connector.Effective).
 * `set` is what was saved: a missing switch or folder, or a 0 number, is the default.
 */
type NumberKey = "syncLimit" | "reconcileMinutes" | "notifyLimit" | "messageLimit"
type FolderKey = "labelsFolder" | "sharedFolder"
type SwitchKey = "sharedMailboxes" | "gmailExtension" | "copyFromReadOnly" | "xList" | "compress" | "gluonIdHeader" | "dbVacuum"
type SettingKey = NumberKey | FolderKey | SwitchKey

export type ImapEffectiveSettings = Record<NumberKey, number> & Record<FolderKey, string> & Record<SwitchKey, boolean>
export type ImapSetSettings = Partial<ImapEffectiveSettings>

export interface ImapSettingsView {
  set: ImapSetSettings
  effective: ImapEffectiveSettings
  defaults: ImapEffectiveSettings
  /** Saved, but the IMAP server applies them at its next start (by key). Older servers leave it out. */
  restartRequired?: string[]
}

/** What the super admin changed: numbers as typed ("" = default), switches and folders (null = default). */
type Draft = Partial<Record<NumberKey, string> & Record<FolderKey, string | null> & Record<SwitchKey, boolean | null>>

const SYNC_LIMIT_MAX = 100_000
const RECONCILE_MINUTES_MAX = 24 * 60
const MESSAGE_LIMIT_MIN = 1000 // RFC 9738

type Spec = { label: string; restart?: boolean } & (
  | { key: NumberKey; kind: "number"; negative?: boolean; hint: (e: ImapEffectiveSettings, d: ImapEffectiveSettings) => string; check: (n: number) => string; placeholder: (d: ImapEffectiveSettings) => string }
  | { key: FolderKey; kind: "folder"; hint: (e: ImapEffectiveSettings) => string }
  | { key: SwitchKey; kind: "switch"; hint: string }
)

const GROUPS: { title: string; specs: Spec[] }[] = [
  {
    title: "Sync",
    specs: [
      {
        key: "syncLimit", kind: "number", label: "Messages per folder",
        placeholder: (d) => `Default ${d.syncLimit}`,
        hint: (e) => `Newest mail IMAP shows. Now ${e.syncLimit}.`,
        check: (n) => (n < 0 || n > SYNC_LIMIT_MAX ? `From 1 to ${SYNC_LIMIT_MAX}` : ""),
      },
      {
        key: "reconcileMinutes", kind: "number", label: "Reconcile every (minutes)", negative: true,
        placeholder: (d) => `Default ${d.reconcileMinutes === -1 ? "off" : d.reconcileMinutes}`,
        hint: (e) => `-1 turns it off. Now ${e.reconcileMinutes === -1 ? "off" : `every ${e.reconcileMinutes} min`}.`,
        check: (n) => (n < -1 || n > RECONCILE_MINUTES_MAX ? `-1 (off) or up to ${RECONCILE_MINUTES_MAX}` : ""),
      },
    ],
  },
  {
    title: "Folders",
    specs: [
      {
        key: "labelsFolder", kind: "folder", label: "Labels folder",
        hint: (e) => (e.labelsFolder ? `Labels show as folders under ${e.labelsFolder}/. Empty: as keywords only.` : "Labels show as keywords only, not as folders."),
      },
      {
        key: "sharedMailboxes", kind: "switch", label: "Shared mailboxes",
        hint: "Serves shared mailboxes over IMAP: their own login and the shared folder.",
      },
      {
        key: "sharedFolder", kind: "folder", label: "Shared folder", restart: true,
        hint: (e) => (e.sharedFolder ? `Members see shared mailboxes under ${e.sharedFolder}/. Empty: only through their own login.` : "Shared mailboxes are reachable only through their own login."),
      },
    ],
  },
  {
    title: "Client compatibility",
    specs: [
      { key: "gmailExtension", kind: "switch", label: "Gmail extension", restart: true, hint: "X-GM-EXT-1: Gmail labels, message and thread ids." },
      { key: "xList", kind: "switch", label: "XLIST", restart: true, hint: "Gmail's XLIST, for older mail apps." },
      { key: "compress", kind: "switch", label: "Compression", restart: true, hint: "COMPRESS=DEFLATE." },
      { key: "copyFromReadOnly", kind: "switch", label: "Copy from read-only folders", restart: true, hint: "COPY after EXAMINE." },
    ],
  },
  {
    title: "Advanced",
    specs: [
      { key: "gluonIdHeader", kind: "switch", label: "Gluon id header", restart: true, hint: "X-Pm-Gluon-Id: a message downloaded and appended again is not duplicated." },
      { key: "dbVacuum", kind: "switch", label: "Compact databases at load", restart: true, hint: "Rebuilds the gluon databases once at load to give deleted mail's space back." },
      {
        key: "notifyLimit", kind: "number", label: "NOTIFY limit", restart: true,
        placeholder: () => "Default 10000",
        hint: (e) => `What one NOTIFY session keeps. Now ${e.notifyLimit || "10000 (gluon's default)"}.`,
        check: (n) => (n < 0 ? "0 (default) or more" : ""),
      },
      {
        key: "messageLimit", kind: "number", label: "MESSAGELIMIT", restart: true,
        placeholder: () => "Off",
        hint: (e) => `Empty turns it off; when on, at least ${MESSAGE_LIMIT_MIN} (RFC 9738). Now ${e.messageLimit || "off"}.`,
        check: (n) => (n !== 0 && n < MESSAGE_LIMIT_MIN ? `Empty (off) or at least ${MESSAGE_LIMIT_MIN}` : ""),
      },
    ],
  },
]

const SPECS = GROUPS.flatMap((g) => g.specs)
const LABELS = Object.fromEntries(SPECS.map((s) => [s.key, s.label])) as Record<SettingKey, string>

function errorMessage(error: unknown, fallback: string): string {
  const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
  return message || (error instanceof Error ? error.message : fallback)
}

/** The number as saved, for the input: "" when it is the default. */
function savedNumber(set: ImapSetSettings, key: NumberKey): string {
  return set[key] ? String(set[key]) : ""
}

/**
 * h-panel, super admin only: the IMAP server's settings, for every account on every replica. Saving sends only what
 * changed (the server merges it like a PATCH); null, or 0 for a number, puts a setting back to its default.
 */
export function ImapSettingsSection({ settings, failed, onSaved }: {
  settings: ImapSettingsView | null
  failed: boolean
  onSaved: () => void
}) {
  const { toast } = useToast()
  const [draft, setDraft] = useState<Draft>({})
  const [saving, setSaving] = useState(false)
  const dirty = Object.keys(draft).length > 0

  if (!settings) {
    return (
      <Section className="mb-6" title="Settings" description="For every account on every IMAP server.">
        {failed ? <p className="text-sm text-muted-foreground">Settings show once the IMAP server answers.</p> : <RowsSkeleton rows={4} />}
      </Section>
    )
  }

  const { set, effective, defaults } = settings
  const restartRequired = settings.restartRequired ?? []
  const change = (patch: Draft) => setDraft((d) => ({ ...d, ...patch }))

  const numberValue = (key: NumberKey) => draft[key] ?? savedNumber(set, key)
  const folderValue = (key: FolderKey): string | null => (key in draft ? draft[key] ?? null : set[key] ?? null)
  const switchValue = (key: SwitchKey): boolean | null => (key in draft ? draft[key] ?? null : set[key] ?? null)

  const errors: Partial<Record<NumberKey, string>> = {}
  for (const spec of SPECS) {
    if (spec.kind !== "number") continue
    const raw = numberValue(spec.key).trim()
    if (raw === "") continue
    const n = Number(raw)
    errors[spec.key] = Number.isInteger(n) ? spec.check(n) : "A whole number"
    if (!errors[spec.key]) delete errors[spec.key]
  }
  const invalid = Object.keys(errors).length > 0

  const save = async () => {
    const patch: Record<string, number | string | boolean | null> = {}
    for (const [key, value] of Object.entries(draft) as [SettingKey, string | boolean | null | undefined][]) {
      const spec = SPECS.find((s) => s.key === key)!
      patch[key] = spec.kind === "number" ? (String(value ?? "").trim() === "" ? 0 : Number(value))
        // The server trims a folder the same way
        : spec.kind === "folder" && typeof value === "string" ? value.trim().replace(/^\/+|\/+$/g, "")
        : value ?? null
    }
    // apiv2 checks these two on every save; with the PATCH merge, sending them as they stand changes nothing.
    patch.syncLimit ??= Number(numberValue("syncLimit") || 0)
    patch.reconcileMinutes ??= Number(numberValue("reconcileMinutes") || 0)

    setSaving(true)
    try {
      const { data: body } = await API.setImapSettings(patch)
      if (!body.success) throw new Error(body.message)
      // Each replica answers with its settings after the merge: flag what did not arrive.
      const replies = (body.result?.replies ?? []) as { ok: boolean; data?: Partial<ImapSettingsView> }[]
      const saved = replies.find((r) => r.ok && r.data?.set)?.data?.set
      const dropped = saved
        ? (Object.keys(patch) as SettingKey[]).filter((key) => {
            const sent = patch[key]
            const got = saved[key]
            return sent === null || sent === 0 ? got !== undefined && got !== 0 : got !== sent
          })
        : []
      if (dropped.length) {
        toast({
          variant: "destructive",
          title: "Some settings were not saved",
          description: `${dropped.map((k) => LABELS[k]).join(", ")}: apiv2 may not pass them on to the IMAP server yet.`,
        })
      } else {
        toast({ title: body.message })
      }
      setDraft({})
      onSaved()
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not save the settings") })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Section
      className="mb-6"
      title="Settings"
      description="For every account on every IMAP server. A setting left at its default follows the server's built-in value."
      actions={
        <>
          {dirty && (
            <Button variant="ghost" size="sm" onClick={() => setDraft({})} disabled={saving}>
              Discard
            </Button>
          )}
          <Button size="sm" onClick={() => void save()} disabled={!dirty || saving || invalid}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      {restartRequired.length > 0 && (
        <div className="mb-5 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-800 dark:text-amber-300">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            These apply after the IMAP server restarts:{" "}
            {restartRequired.map((key) => LABELS[key as SettingKey] ?? key).join(", ")}.
          </span>
        </div>
      )}

      <div className="space-y-6">
        {GROUPS.map((group) => (
          <div key={group.title}>
            <h3 className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">{group.title}</h3>
            <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
              {group.specs.map((spec) => {
                const id = `imap-${spec.key}`
                let isDefault: boolean
                let control: ReactNode
                let hint: string
                let reset: () => void

                if (spec.kind === "number") {
                  const value = numberValue(spec.key)
                  isDefault = value.trim() === "" || Number(value) === 0
                  reset = () => change({ [spec.key]: "" })
                  hint = errors[spec.key] || spec.hint(effective, defaults)
                  control = (
                    <Input
                      id={id}
                      inputMode="numeric"
                      className="h-9 w-44"
                      placeholder={spec.placeholder(defaults)}
                      value={value}
                      aria-invalid={Boolean(errors[spec.key])}
                      onChange={(e) => change({ [spec.key]: e.target.value.replace(spec.negative ? /[^\d-]/g : /[^\d]/g, "") })}
                    />
                  )
                } else if (spec.kind === "folder") {
                  const value = folderValue(spec.key)
                  isDefault = value === null
                  reset = () => change({ [spec.key]: null })
                  hint = spec.hint({ ...effective, [spec.key]: value ?? defaults[spec.key] })
                  control = (
                    <Input
                      id={id}
                      className="h-9 w-44"
                      placeholder="Empty: off"
                      value={value ?? defaults[spec.key]}
                      onChange={(e) => change({ [spec.key]: e.target.value })}
                    />
                  )
                } else {
                  const value = switchValue(spec.key)
                  isDefault = value === null
                  reset = () => change({ [spec.key]: null })
                  hint = spec.hint
                  control = (
                    <Switch
                      id={id}
                      checked={value ?? defaults[spec.key]}
                      onCheckedChange={(checked) => change({ [spec.key]: checked })}
                    />
                  )
                }

                return (
                  <div key={spec.key} className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Label htmlFor={id}>{spec.label}</Label>
                      {isDefault && <Pill>Default</Pill>}
                      {spec.restart && <Pill tone={restartRequired.includes(spec.key) ? "amber" : "neutral"}>Next restart</Pill>}
                      {spec.key in draft && <Pill tone="blue">Unsaved</Pill>}
                    </div>
                    <div className="flex items-center gap-2">
                      {control}
                      {!isDefault && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-muted-foreground"
                          title="Back to the default"
                          onClick={reset}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span className="sr-only">Back to the default</span>
                        </Button>
                      )}
                    </div>
                    <p className={`text-xs ${errors[spec.key as NumberKey] ? "text-red-600" : "text-muted-foreground"}`}>{hint}</p>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}
