"use client"

import { useEffect, useRef, useState, type ClipboardEvent, type ReactNode } from "react"
import { Building2, Check, ChevronsUpDown, Globe, Loader2, Mail, ShieldCheck, UserPlus, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Pill } from "@/components/h-panel/kit"
import {
  LOOKUP_RESULTS, lookupApi, MAILBOX_MIN_QUERY, NOTICE_LIMITS,
  type DomainOption, type OrgOption, type PeopleSide, type PersonKind, type PersonOption,
} from "../_lib/api"

/** How long typing pauses before a search goes to the server. */
const DEBOUNCE_MS = 250

interface SearchState<T> {
  results: T[]
  loading: boolean
  error: string | null
}

/**
 * Server-side search while the picker is open: debounced, the previous request cancelled, nothing sent below
 * `minChars` (the results are then empty). `key` names what else the search depends on (the side for people).
 */
function useServerSearch<T>(
  open: boolean,
  query: string,
  run: (q: string, signal: AbortSignal) => Promise<T[]>,
  minChars = 0,
  key = "",
): SearchState<T> {
  // The answer kept is for one search (`for`): while another is pending it is stale, and the state says loading
  const [answer, setAnswer] = useState<{ for: string; results: T[]; error: string | null }>({ for: "", results: [], error: null })
  const runRef = useRef(run)
  useEffect(() => {
    runRef.current = run
  })

  const q = query.trim()
  const short = q.length < minChars
  const want = `${key}\u0000${q}`

  useEffect(() => {
    if (!open || short) return
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      runRef.current(q, ctrl.signal)
        .then((results) => !ctrl.signal.aborted && setAnswer({ for: want, results, error: null }))
        .catch((e: unknown) => !ctrl.signal.aborted && setAnswer({ for: want, results: [], error: e instanceof Error ? e.message : "Could not search" }))
    }, q ? DEBOUNCE_MS : 0)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [open, short, q, want])

  if (short) return { results: [], loading: false, error: null }
  return { results: answer.results, loading: answer.for !== want, error: answer.for === want ? answer.error : null }
}

/** The loading, error, too-short and empty states of a picker's list (cmdk's own Empty would show while loading). */
function SearchStatus({ state, query, minChars, tooShort, empty }: {
  state: SearchState<unknown>
  query: string
  minChars: number
  tooShort: string
  empty: string
}) {
  const q = query.trim()
  let text: ReactNode = null
  if (q.length < minChars) text = tooShort
  else if (state.loading && state.results.length) {
    // The previous results stay below while the new ones come
    return (
      <div role="status" className="flex items-center gap-2 px-3 py-1.5 text-[11px] text-muted-foreground">
        <Loader2 className="size-3 animate-spin" /> Searching…
      </div>
    )
  } else if (state.loading) text = <span className="inline-flex items-center gap-2"><Loader2 className="size-3.5 animate-spin" /> Searching…</span>
  else if (state.error) text = <span className="text-red-600 dark:text-red-400">{state.error}</span>
  else if (!state.results.length) text = q ? `${empty} “${q}”.` : `${empty}.`
  if (!text) return null
  return <div role="status" className="px-3 py-6 text-center text-sm text-muted-foreground">{text}</div>
}

const triggerClass = "h-auto min-h-9 w-full min-w-0 justify-between gap-2 py-1.5 font-normal"

// ── Domain ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Every domain on AirSend, searched by name or by its owner's email. The value is the domain name; each shows its
 * owner (the tenant). `selected` is the chosen domain's details when known (a saved notice has only the name: its
 * owner is looked up once).
 */
export function DomainPicker({ id, value, selected, onChange }: {
  id: string
  value: string
  selected: DomainOption | null
  onChange: (domain: string, option: DomainOption | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const state = useServerSearch(open, query, (q, signal) => lookupApi.domains(q, signal))

  // A saved notice names only the domain: find its owner for the label
  useEffect(() => {
    if (!value || selected?.domain === value) return
    const ctrl = new AbortController()
    lookupApi.domains(value, ctrl.signal)
      .then((hits) => {
        const hit = hits.find((h) => h.domain === value)
        if (hit && !ctrl.signal.aborted) onChange(value, hit)
      })
      .catch(() => {})
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const owner = selected?.domain === value ? selected.owner_email : null

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQuery("") }}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={open} aria-haspopup="listbox" className={triggerClass}>
          <span className="flex min-w-0 items-center gap-2">
            <Globe className="size-4 shrink-0 text-muted-foreground" />
            {value ? (
              <span className="min-w-0 text-left">
                <span className="block truncate">{value}</span>
                {owner && <span className="block truncate text-[11px] text-muted-foreground">{owner}</span>}
              </span>
            ) : (
              <span className="truncate text-muted-foreground">Choose a domain…</span>
            )}
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(26rem,calc(100vw-2rem))] p-0">
        <Command shouldFilter={false} label="Domains">
          <CommandInput value={query} onValueChange={setQuery} placeholder="Search domains or owner email…" aria-label="Search domains" />
          <CommandList className="max-h-72">
            <SearchStatus state={state} query={query} minChars={0} tooShort="" empty="No domain matches" />
            {state.results.length > 0 && (
              <CommandGroup>
                {state.results.map((d) => (
                  <CommandItem
                    key={d.domain}
                    value={d.domain}
                    onSelect={() => {
                      onChange(d.domain, d)
                      setOpen(false)
                      setQuery("")
                    }}
                    className="gap-2"
                  >
                    <Check className={cn("size-3.5 shrink-0", d.domain === value ? "opacity-100" : "opacity-0")} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{d.domain}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {d.owner_email ?? "No owner"}{d.org_name ? ` · ${d.org_name}` : ""}
                      </span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
          {state.results.length >= LOOKUP_RESULTS && (
            <p className="border-t px-3 py-1.5 text-[11px] text-muted-foreground">The first {LOOKUP_RESULTS}: type more to narrow them.</p>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  )
}

// ── Organization ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Every organization, searched by name, owner email or id. The value is the id; the label its name. */
export function OrgPicker({ id, value, name, onChange }: {
  id: string
  value: string
  name: string
  onChange: (orgId: string, name: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const state = useServerSearch(open, query, (q, signal) => lookupApi.orgs(q, signal))

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQuery("") }}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={open} aria-haspopup="listbox" className={triggerClass}>
          <span className="flex min-w-0 items-center gap-2">
            <Building2 className="size-4 shrink-0 text-muted-foreground" />
            {value ? (
              <span className="min-w-0 text-left">
                <span className="block truncate">{name || "Organization"}</span>
                <span className="block truncate text-[11px] text-muted-foreground">#{value}</span>
              </span>
            ) : (
              <span className="truncate text-muted-foreground">Choose an organization…</span>
            )}
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(26rem,calc(100vw-2rem))] p-0">
        <Command shouldFilter={false} label="Organizations">
          <CommandInput value={query} onValueChange={setQuery} placeholder="Search by name, owner email or id…" aria-label="Search organizations" />
          <CommandList className="max-h-72">
            <SearchStatus state={state} query={query} minChars={0} tooShort="" empty="No organization matches" />
            {state.results.length > 0 && (
              <CommandGroup>
                {state.results.map((o: OrgOption) => (
                  <CommandItem
                    key={o.id}
                    value={String(o.id)}
                    onSelect={() => {
                      onChange(String(o.id), o.name)
                      setOpen(false)
                      setQuery("")
                    }}
                    className="gap-2"
                  >
                    <Check className={cn("size-3.5 shrink-0", String(o.id) === value ? "opacity-100" : "opacity-0")} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{o.name}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        #{o.id}{o.owner_email ? ` · ${o.owner_email}` : ""} · {o.domains} {o.domains === 1 ? "domain" : "domains"}
                      </span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
          {state.results.length >= LOOKUP_RESULTS && (
            <p className="border-t px-3 py-1.5 text-[11px] text-muted-foreground">The first {LOOKUP_RESULTS}: type more to narrow them.</p>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  )
}

// ── Specific people ──────────────────────────────────────────────────────────────────────────────────────────────────

/** A chosen person. `kinds` null: not checked yet; empty: not on AirSend (the API would refuse the notice). */
export interface PersonChip {
  email: string
  name: string | null
  kinds: PersonKind[] | null
}

export const chipOf = (p: PersonOption): PersonChip => ({ email: p.email, name: p.name, kinds: p.kinds })

const KIND_LABEL: Record<PersonKind, string> = { tenant: "Tenant", mailbox: "Mailbox" }

function KindPills({ kinds }: { kinds: PersonKind[] }) {
  return (
    <>
      {kinds.map((k) => (
        <Pill key={k} tone={k === "tenant" ? "violet" : "blue"} className="shrink-0">{KIND_LABEL[k]}</Pill>
      ))}
    </>
  )
}

const SIDES: Array<{ value: PeopleSide; label: string; icon: typeof Mail }> = [
  { value: "all", label: "Both", icon: UserPlus },
  { value: "admins", label: "Tenants", icon: ShieldCheck },
  { value: "webmail", label: "Mailboxes", icon: Mail },
]

const listOf = (emails: string[]) => `${emails.slice(0, 8).join(", ")}${emails.length > 8 ? ` and ${emails.length - 8} more` : ""}`

const splitEmails = (text: string) => [...new Set(text.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter((e) => e.includes("@")))]

/**
 * Specific people: h-panel admins (tenants, by email or name) and/or mailboxes (by address, from MAILBOX_MIN_QUERY
 * characters), one search with a label on each; the toggle narrows it to one side. What is stored is the emails, as
 * before. Chosen people are removable chips. Pasting a list of emails adds each one found; the rest are named.
 */
export function PeoplePicker({ id, value, onChange }: {
  id: string
  value: PersonChip[]
  onChange: (next: PersonChip[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [side, setSide] = useState<PeopleSide>("all")
  const [pasting, setPasting] = useState(false)
  const [pasteNote, setPasteNote] = useState<string | null>(null)
  const minChars = side === "admins" ? 0 : MAILBOX_MIN_QUERY
  const state = useServerSearch(open, query, (q, signal) => lookupApi.people(q, side, signal), minChars, side)

  // Chips of a saved notice (or a paste still being checked): what each email is
  const valueRef = useRef(value)
  useEffect(() => {
    valueRef.current = value
  })
  const [failedFor, setFailedFor] = useState("")
  const unchecked = value.filter((p) => p.kinds === null).map((p) => p.email).join(",")
  useEffect(() => {
    if (!unchecked) return
    let cancelled = false
    lookupApi.resolvePeople(unchecked.split(","))
      .then(({ found }) => {
        if (cancelled) return
        const byEmail = new Map(found.map((p) => [p.email, p]))
        onChange(valueRef.current.map((c) => (c.kinds !== null ? c : byEmail.has(c.email) ? chipOf(byEmail.get(c.email)!) : { ...c, kinds: [] })))
      })
      // Unchecked chips stay as they are: the API checks every email when the notice is saved
      .catch(() => !cancelled && setFailedFor(unchecked))
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unchecked])

  const checkFailed = Boolean(unchecked) && failedFor === unchecked
  const chosen = new Set(value.map((p) => p.email))
  const full = value.length >= NOTICE_LIMITS.targets

  const add = (p: PersonOption) => {
    if (chosen.has(p.email) || full) return
    onChange([...value, chipOf(p)])
  }
  const toggle = (p: PersonOption) => (chosen.has(p.email) ? onChange(value.filter((c) => c.email !== p.email)) : add(p))
  const remove = (email: string) => onChange(value.filter((c) => c.email !== email))

  const onPaste = async (e: ClipboardEvent<HTMLInputElement>) => {
    const emails = splitEmails(e.clipboardData.getData("text"))
    // One address: an ordinary search
    if (emails.length < 2) return
    e.preventDefault()
    setPasting(true)
    setPasteNote(null)
    try {
      const { found, missing } = await lookupApi.resolvePeople(emails)
      const have = new Set(valueRef.current.map((c) => c.email))
      const room = Math.max(0, NOTICE_LIMITS.targets - valueRef.current.length)
      const fresh = found.filter((p) => !have.has(p.email))
      onChange([...valueRef.current, ...fresh.slice(0, room).map(chipOf)])
      const notes: string[] = []
      if (missing.length) notes.push(`Not on AirSend, not added: ${listOf(missing)}.`)
      if (fresh.length > room) notes.push(`Over the limit of ${NOTICE_LIMITS.targets}, not added: ${listOf(fresh.slice(room).map((p) => p.email))}.`)
      setPasteNote(notes.join(" ") || null)
      setQuery("")
    } catch (err) {
      setPasteNote(err instanceof Error ? err.message : "Could not check the emails")
    } finally {
      setPasting(false)
    }
  }

  const tooShort = side === "webmail"
    ? `Type at least ${MAILBOX_MIN_QUERY} characters to search mailboxes.`
    : `Type at least ${MAILBOX_MIN_QUERY} characters to search tenants and mailboxes.`

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={side}
          onValueChange={(v) => v && setSide(v as PeopleSide)}
          aria-label="Search among"
        >
          {SIDES.map((s) => (
            <ToggleGroupItem key={s.value} value={s.value} className="h-7 gap-1.5 px-2.5 text-xs" aria-label={`Search ${s.label.toLowerCase()}`}>
              <s.icon className="size-3.5" /> {s.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <span className="text-[11px] tabular-nums text-muted-foreground">{value.length}/{NOTICE_LIMITS.targets}</span>
      </div>

      <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQuery("") }}>
        <PopoverTrigger asChild>
          <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={open} aria-haspopup="listbox" className={triggerClass} disabled={full}>
            <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
              <UserPlus className="size-4 shrink-0" />
              <span className="truncate">
                {full
                  ? `At most ${NOTICE_LIMITS.targets} people`
                  : side === "admins" ? "Add tenants (h-panel admins)…" : side === "webmail" ? "Add mailboxes…" : "Add tenants or mailboxes…"}
              </span>
            </span>
            <ChevronsUpDown className="size-3.5 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(28rem,calc(100vw-2rem))] p-0">
          <Command shouldFilter={false} label="People">
            <CommandInput
              value={query}
              onValueChange={setQuery}
              onPaste={onPaste}
              readOnly={pasting}
              placeholder={side === "admins" ? "Search tenants by email or name…" : "Search by email or name, or paste a list…"}
              aria-label="Search people"
            />
            <CommandList className="max-h-72">
              {pasting ? (
                <div role="status" className="flex items-center justify-center gap-2 px-3 py-6 text-sm text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" /> Checking the pasted emails…
                </div>
              ) : (
                <SearchStatus state={state} query={query} minChars={minChars} tooShort={tooShort} empty="Nobody matches" />
              )}
              {!pasting && state.results.length > 0 && (
                <CommandGroup>
                  {state.results.map((p) => {
                    const on = chosen.has(p.email)
                    return (
                      <CommandItem key={p.email} value={p.email} onSelect={() => toggle(p)} disabled={!on && full} className="gap-2">
                        <Check className={cn("size-3.5 shrink-0", on ? "opacity-100" : "opacity-0")} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{p.email}</span>
                          {(p.name || p.domain) && (
                            <span className="block truncate text-[11px] text-muted-foreground">{[p.name, p.domain].filter(Boolean).join(" · ")}</span>
                          )}
                        </span>
                        <KindPills kinds={p.kinds} />
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              )}
            </CommandList>
            {!pasting && query.trim().length >= minChars && state.results.length >= LOOKUP_RESULTS && (
              <p className="border-t px-3 py-1.5 text-[11px] text-muted-foreground">The first {LOOKUP_RESULTS}: type more to narrow them.</p>
            )}
          </Command>
        </PopoverContent>
      </Popover>

      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Chosen people">
          {value.map((p) => {
            const missing = p.kinds !== null && p.kinds.length === 0
            return (
              <li
                key={p.email}
                className={cn(
                  "inline-flex max-w-full items-center gap-1.5 rounded-full border py-0.5 pl-2.5 pr-1 text-xs",
                  missing ? "border-red-500/50 bg-red-500/5 text-red-700 dark:text-red-400" : "border-border/70 bg-muted/40",
                )}
                title={p.name ? `${p.name} <${p.email}>` : p.email}
              >
                <span className="truncate">{p.email}</span>
                {p.kinds === null ? (
                  checkFailed ? null : <Loader2 className="size-3 shrink-0 animate-spin text-muted-foreground" aria-label="Checking" />
                ) : missing ? (
                  <span className="shrink-0 text-[11px] font-medium">Not on AirSend</span>
                ) : (
                  <KindPills kinds={p.kinds} />
                )}
                <button
                  type="button"
                  onClick={() => remove(p.email)}
                  className="rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Remove ${p.email}`}
                >
                  <X className="size-3" />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {pasteNote && (
        <p className="text-[11px] text-amber-700 dark:text-amber-400" role="status">
          {pasteNote}
          <button type="button" className="ml-1 underline underline-offset-2" onClick={() => setPasteNote(null)}>Dismiss</button>
        </p>
      )}
    </div>
  )
}
