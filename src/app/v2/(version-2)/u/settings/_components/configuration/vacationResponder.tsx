"use client"

import { useState } from "react"
import { format } from "date-fns"
import { CalendarIcon, Check, X } from "lucide-react"
import { toast } from "sonner"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { useAppSelector } from "@/store/hooks"
import { useCachedQuery } from "@/hooks/use-cached-query"
import { vacationApi, vacationKey } from "@/lib/api/vacation"
import { vacationBound, vacationDay } from "@/lib/vacation-dates"
import type { VacationState } from "@/lib/types/mail-rules"

type Draft = { enabled: boolean; subject: string; message: string; start?: Date; end?: Date }

const draftOf = (v: VacationState): Draft => ({
  enabled: v.enabled,
  subject: v.subject ?? "",
  message: v.message ?? "",
  start: vacationDay(v.startDate),
  end: vacationDay(v.endDate),
})

function DayPicker({ label, placeholder, value, onChange, disabled }: {
  label: string
  placeholder: string
  value?: Date
  onChange: (day?: Date) => void
  disabled?: (day: Date) => boolean
}) {
  return (
    <div className="flex flex-col space-y-1">
      <Label className="text-xs font-medium">{label}</Label>
      <div className="flex gap-1">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className={cn("flex-1 h-9 pl-3 text-left font-normal text-xs sm:text-sm rounded-xl", !value && "text-muted-foreground")}
            >
              {value ? format(value, "PPP") : <span>{placeholder}</span>}
              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar mode="single" selected={value} onSelect={(d) => onChange(d ?? undefined)} disabled={disabled} />
          </PopoverContent>
        </Popover>
        {value && (
          <Button type="button" variant="ghost" size="icon" className="size-9 rounded-xl" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => onChange(undefined)}>
            <X className="size-4" />
          </Button>
        )}
      </div>
    </div>
  )
}

function VacationForm({ initial, onSaved }: { initial: VacationState; onSaved: (v: VacationState) => void }) {
  const [draft, setDraft] = useState<Draft>(() => draftOf(initial))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))

  const save = async () => {
    if (draft.enabled && !draft.message.trim()) {
      setError("Write the message senders get while you're away")
      return
    }
    if (draft.start && draft.end && draft.end < draft.start) {
      setError("The last day is before the first day")
      return
    }
    setError("")
    setSaving(true)
    try {
      onSaved(
        await vacationApi.save({
          enabled: draft.enabled,
          subject: draft.subject.trim(),
          message: draft.message,
          startDate: draft.start ? vacationBound(draft.start, false) : "",
          endDate: draft.end ? vacationBound(draft.end, true) : "",
        }),
      )
      toast.success(draft.enabled ? "Vacation reply saved" : "Vacation reply turned off")
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Could not save the vacation reply")
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {draft.enabled && (
        <CardContent className="space-y-4 pt-2 border-t border-border/40 animate-in fade-in duration-150">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <DayPicker
              label="First day"
              placeholder="From now"
              value={draft.start}
              onChange={(start) => set({ start })}
            />
            <DayPicker
              label="Last day"
              placeholder="Until I turn it off"
              value={draft.end}
              onChange={(end) => set({ end })}
              disabled={draft.start ? (d) => d < draft.start! : undefined}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="vacation-subject" className="text-xs sm:text-sm font-medium">Subject</Label>
            <Input
              id="vacation-subject"
              value={draft.subject}
              maxLength={200}
              placeholder="e.g. Out of office until Monday"
              onChange={(e) => set({ subject: e.target.value })}
              className="text-xs sm:text-sm rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="vacation-message" className="text-xs sm:text-sm font-medium">Message</Label>
            <Textarea
              id="vacation-message"
              value={draft.message}
              placeholder="I am away and will have limited access to email until [return date]."
              onChange={(e) => set({ message: e.target.value })}
              className="min-h-[120px] text-xs sm:text-sm rounded-xl"
            />
          </div>
          <p className="text-[11px] sm:text-xs text-muted-foreground">
            Mailing lists, automated mail and no-reply addresses don&apos;t get a reply.
          </p>
        </CardContent>
      )}
      <CardContent className={cn("flex items-center justify-between gap-3", draft.enabled ? "pt-0" : "pt-2 border-t border-border/40")}>
        <div className="flex items-center gap-2">
          <Switch id="vacation-enabled" checked={draft.enabled} onCheckedChange={(enabled) => set({ enabled })} />
          <Label htmlFor="vacation-enabled" className="text-xs sm:text-sm font-normal cursor-pointer">
            {draft.enabled ? "Reply while I'm away" : "Off"}
          </Label>
        </div>
        <Button type="button" size="sm" disabled={saving} onClick={save} className="rounded-xl px-5 gap-1.5">
          <Check className="size-4" />
          {saving ? "Saving…" : "Save vacation reply"}
        </Button>
      </CardContent>
      {error && <p className="px-6 pb-4 -mt-2 text-destructive text-xs">{error}</p>}
    </>
  )
}

/** The out-of-office responder: its own load and save (PUT /api/v1/vacation), apart from the rest of Email Config. */
export function VacationResponder() {
  const scope = useAppSelector((s) => s.accounts.currAccount?.email)?.trim().toLowerCase()
  const query = useCachedQuery(scope ? vacationKey(scope) : null, vacationApi.fetcher, { revalidateOnFocus: false })
  const state = query.data
  // When the page opened: enough to tell "scheduled" from "ended" (the server's `active` says whether it's on now)
  const [openedAt] = useState(Date.now)

  const status = !state?.enabled
    ? null
    : state.active
      ? <Badge className="text-[10px] bg-emerald-600 hover:bg-emerald-600">On now</Badge>
      : vacationDay(state.startDate) && Date.parse(state.startDate) > openedAt
        ? <Badge variant="secondary" className="text-[10px]">Scheduled</Badge>
        : <Badge variant="outline" className="text-[10px]">Not replying</Badge>

  return (
    <Card className="rounded-2xl border-border/70 bg-card/70 shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <CardTitle className="text-base sm:text-lg">Out of Office Responder</CardTitle>
          {status}
        </div>
        <CardDescription className="text-xs sm:text-sm">
          Answer new mail automatically while you&apos;re away, for the dates you choose
        </CardDescription>
      </CardHeader>
      {state ? (
        // Re-seeded when the server's copy changes (another device, or the mail view's "Turn off")
        <VacationForm key={`${state.enabled}|${state.startDate}|${state.endDate}|${state.subject}|${state.message}`} initial={state} onSaved={(v) => void query.mutate(v)} />
      ) : query.error ? (
        <CardContent className="space-y-2">
          <p className="text-xs sm:text-sm text-muted-foreground">Could not load the vacation reply.</p>
          <Button variant="outline" size="sm" className="h-8 rounded-xl text-xs" onClick={() => void query.revalidate()}>Try again</Button>
        </CardContent>
      ) : (
        <CardContent><Skeleton className="h-10 w-full rounded-xl" /></CardContent>
      )}
    </Card>
  )
}
