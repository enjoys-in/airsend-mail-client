"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Section } from "@/components/h-panel/kit"
import { planSize, type AdminPlan, type MailboxLimits } from "./use-plan"

type Field = keyof MailboxLimits
type SizeUnit = "MB" | "GB"
const UNIT_BYTES: Record<SizeUnit, number> = { MB: 1024 * 1024, GB: 1024 * 1024 * 1024 }

const FIELDS: { key: Field; label: string; hint: string }[] = [
  { key: "mailbox_size", label: "Mailbox size", hint: "Mail and attachments." },
  { key: "emails_per_day", label: "Emails a day", hint: "Webmail, SMTP and API together." },
  { key: "emails_per_minute", label: "Emails a minute", hint: "Over SMTP." },
  { key: "api_send_per_min", label: "API sends a minute", hint: "For each API key." },
  { key: "api_get_per_min", label: "API reads a minute", hint: "For each API key." },
]

/** What the form holds: the plan, and as typed the settings changed on top of it. */
export interface MailboxPlanState {
  planId: string | null
  custom: boolean
  edits: Partial<Record<Field, string>>
  /** Unit of the mailbox size; null: the one that suits the plan's size. */
  unit: SizeUnit | null
}
export const emptyMailboxPlan: MailboxPlanState = { planId: null, custom: false, edits: {}, unit: null }

/** The form for a mailbox as it is now: its plan, with the settings changed on top of it. */
export function mailboxPlanState(planId: string, overrides?: Partial<MailboxLimits> | null): MailboxPlanState {
  const size = overrides?.mailbox_size
  const unit: SizeUnit | null = size === undefined ? null : size >= UNIT_BYTES.GB ? "GB" : "MB"
  const edits = Object.fromEntries(
    Object.entries(overrides ?? {}).map(([key, value]) => [key, String(key === "mailbox_size" ? value / UNIT_BYTES[unit ?? "MB"] : value)]),
  )
  return { planId, custom: Object.keys(edits).length > 0, edits, unit }
}

const selectedPlan = (plan: AdminPlan, state: MailboxPlanState) =>
  plan.mailbox_plans.find((p) => p.id === state.planId) ?? plan.mailbox_plans[0]

const sizeUnit = (state: MailboxPlanState, limits: MailboxLimits): SizeUnit =>
  state.unit ?? (limits.mailbox_size >= UNIT_BYTES.GB ? "GB" : "MB")

const toValue = (key: Field, text: string, unit: SizeUnit) =>
  key === "mailbox_size" ? Math.round(Number(text) * UNIT_BYTES[unit]) : Number(text)

const showValue = (key: Field, value: number) => (key === "mailbox_size" ? planSize(value) : value.toLocaleString())

function fieldError(key: Field, text: string, unit: SizeUnit, max: number): string | null {
  const value = toValue(key, text, unit)
  if (!text.trim() || !Number.isInteger(value) || value < 1) return key === "mailbox_size" ? "Enter a size above 0." : "Enter a whole number above 0."
  return value > max ? `At most ${showValue(key, max)}.` : null
}

/** The API's { plan, custom }, or why it can't be sent yet. */
export function readMailboxPlan(plan: AdminPlan, state: MailboxPlanState): { plan: string; custom?: Partial<MailboxLimits> } {
  const base = selectedPlan(plan, state)
  if (!state.custom) return { plan: base.id }
  const unit = sizeUnit(state, base.limits)
  const custom: Partial<MailboxLimits> = {}
  for (const { key, label } of FIELDS) {
    const text = state.edits[key]
    if (text === undefined) continue
    const problem = fieldError(key, text, unit, plan.custom_max[key])
    if (problem) throw new Error(`${label}: ${problem}`)
    const value = toValue(key, text, unit)
    if (value !== base.limits[key]) custom[key] = value
  }
  if (Object.keys(custom).length === 0) throw new Error("Change at least one setting, or turn Custom off.")
  return { plan: base.id, custom }
}

type FieldsProps = { plan: AdminPlan; state: MailboxPlanState; onChange: (next: MailboxPlanState) => void }

export function MailboxPlanSection(props: FieldsProps) {
  return (
    <Section title="Plan" description="Sets this mailbox's storage and limits. Turn on Custom to change some of them for this user only.">
      <MailboxPlanFields {...props} />
    </Section>
  )
}

/** Plan of a mailbox: pick one and its settings are filled in; Custom unlocks them, and only the changed ones differ. */
export function MailboxPlanFields({ plan, state, onChange }: FieldsProps) {
  const base = selectedPlan(plan, state)
  const unit = sizeUnit(state, base.limits)

  // A typed size keeps its unit when the plan changes
  const edit = (key: Field, text: string) =>
    onChange({ ...state, edits: { ...state.edits, [key]: text }, unit: key === "mailbox_size" ? unit : state.unit })
  const reset = (key: Field) => {
    const edits = { ...state.edits }
    delete edits[key]
    onChange({ ...state, edits, unit: key === "mailbox_size" ? null : state.unit })
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="mailbox_plan" className="text-sm">{state.custom ? "Based on plan" : "Plan"}</Label>
          <Select value={base.id} onValueChange={(planId) => onChange({ ...state, planId, unit: state.edits.mailbox_size === undefined ? null : state.unit })}>
            <SelectTrigger id="mailbox_plan" className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {plan.mailbox_plans.map((p) => (
                <SelectItem value={p.id} key={p.id}>{p.id === plan.id ? `${p.name} (your plan)` : p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex h-9 items-center gap-2.5">
          <Switch id="mailbox_custom" checked={state.custom} onCheckedChange={(custom) => onChange({ ...state, custom, edits: {}, unit: null })} />
          <Label htmlFor="mailbox_custom" className="text-sm">Custom</Label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {FIELDS.map(({ key, label, hint }) => {
          const text = state.edits[key]
          const edited = state.custom && text !== undefined
          const isSize = key === "mailbox_size"
          const planText = isSize ? String(Number((base.limits[key] / UNIT_BYTES[unit]).toFixed(2))) : String(base.limits[key])
          const problem = edited ? fieldError(key, text, unit, plan.custom_max[key]) : null
          return (
            <div className="space-y-1.5" key={key}>
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={key} className="text-sm">{label}</Label>
                {edited && (
                  <button type="button" className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground" onClick={() => reset(key)}>
                    Use {base.name}&apos;s
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <Input
                  id={key}
                  type="number"
                  min={0}
                  step={isSize ? "any" : 1}
                  className="h-9 flex-1"
                  disabled={!state.custom}
                  value={edited ? text : planText}
                  onChange={(e) => edit(key, e.target.value)}
                  aria-invalid={problem ? "true" : "false"}
                />
                {isSize && (
                  <Select value={unit} onValueChange={(next) => onChange({ ...state, unit: next as SizeUnit })}>
                    <SelectTrigger className="h-9 w-24" aria-label="Unit">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MB">MB</SelectItem>
                      <SelectItem value="GB">GB</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>
              {problem ? (
                <p className="text-xs text-red-600 dark:text-red-400">{problem}</p>
              ) : (
                <p className="text-xs text-muted-foreground">{edited ? `Changed for this user. ${base.name}: ${showValue(key, base.limits[key])}.` : hint}</p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
