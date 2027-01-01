"use client"

import { useMemo, useState } from "react"
import { Plus, Trash2, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import type { RuleActionType, RuleField } from "@/lib/types/mail-rules"
import {
  ACTION_LABELS,
  FIELD_LABELS,
  MAX_ACTIONS,
  MAX_CONDITIONS,
  OPERATOR_LABELS,
  REPEATABLE_ACTIONS,
  isSendAction,
  newAction,
  newCondition,
  operatorsFor,
  validateRuleForm,
  type ActionRow,
  type ConditionRow,
  type FormErrors,
  type RuleForm,
} from "./rule-form"
import { LIVE_ACTIONS, LIVE_FIELDS, useRuleTargets } from "./rule-targets"
import { ForwardTargetBadge, useForwardTargets } from "./forwardTargetBadge"
import { useFeatureAccess } from "@/hooks/use-feature-access"

interface RuleBuilderProps {
  initial: RuleForm
  /** The other rules' names (a name is unique). */
  otherNames: string[]
  saving?: boolean
  onSave: (form: RuleForm) => void
  onCancel: () => void
  /** Opens "Test this rule" with the form as it is now. */
  onTest?: (form: RuleForm) => void
}

const ErrorText = ({ children }: { children?: string }) =>
  children ? <p className="text-destructive text-[11px] sm:text-xs">{children}</p> : null

export function RuleBuilder({ initial, otherNames, saving, onSave, onCancel, onTest }: RuleBuilderProps) {
  const [form, setForm] = useState<RuleForm>(initial)
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const { folders, labels } = useRuleTargets()
  // An organization member's forwarding is their admin's: forward and redirect aren't offered, and a rule's existing
  // ones aren't shown (they are kept as they are when the rule is saved; the API refuses a new or changed one)
  const { isRestrictedSettings: forwardingHidden } = useFeatureAccess()
  const offeredActions = useMemo(
    () => (forwardingHidden ? LIVE_ACTIONS.filter((t) => !isSendAction(t)) : LIVE_ACTIONS),
    [forwardingHidden],
  )

  const update = (patch: Partial<RuleForm>) => {
    const next = { ...form, ...patch }
    setForm(next)
    if (submitted) setErrors(validateRuleForm(next, otherNames))
  }
  const setCondition = (i: number, patch: Partial<ConditionRow>) =>
    update({ conditions: form.conditions.map((c, j) => (j === i ? { ...c, ...patch } : c)) })
  const setAction = (i: number, patch: Partial<ActionRow>) =>
    update({ actions: form.actions.map((a, j) => (j === i ? { ...a, ...patch } : a)) })

  // Most actions are offered once per rule (forward and redirect can repeat); the row's own type stays offered
  const usedActions = useMemo(
    () => new Set(form.actions.map((a) => a.type).filter((t) => !REPEATABLE_ACTIONS.has(t))),
    [form.actions],
  )
  // add_flag / remove_flag aren't offered, but a rule that has them keeps them
  const actionChoices = (current: RuleActionType) =>
    [...offeredActions, ...(offeredActions.includes(current) ? [] : [current])].filter((t) => t === current || !usedActions.has(t))
  const sends = !forwardingHidden && form.actions.some((a) => a.type === "forward" || a.type === "redirect")
  // Whether forwarding addresses need confirming (null: the server doesn't, or hasn't answered yet)
  const forwardTargets = useForwardTargets(!forwardingHidden)
  const confirms = !!forwardTargets.data

  const submit = () => {
    setSubmitted(true)
    const found = validateRuleForm(form, otherNames)
    setErrors(found)
    if (Object.keys(found).length === 0) onSave(form)
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
        <div className="space-y-1.5">
          <Label htmlFor="rule-name" className="text-xs sm:text-sm font-medium">Rule name</Label>
          <Input
            id="rule-name"
            value={form.name}
            placeholder="e.g. Receipts to Archive"
            onChange={(e) => update({ name: e.target.value })}
            className={cn(errors.name && "border-destructive focus-visible:ring-destructive")}
          />
          <ErrorText>{errors.name}</ErrorText>
        </div>
        <div className="flex items-center gap-2 h-9">
          <Switch id="rule-enabled" checked={form.enabled} onCheckedChange={(enabled) => update({ enabled })} />
          <Label htmlFor="rule-enabled" className="text-xs sm:text-sm font-normal cursor-pointer">Enabled</Label>
        </div>
      </div>

      {/* Conditions */}
      <div className="rounded-xl border border-border/70 bg-card/50 p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
          <span className="font-medium">When</span>
          <Select value={form.match} onValueChange={(v) => update({ match: v as RuleForm["match"] })}>
            <SelectTrigger className="h-8 w-auto text-xs sm:text-sm" aria-label="Match all or any">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ALL</SelectItem>
              <SelectItem value="any">ANY</SelectItem>
            </SelectContent>
          </Select>
          <span className="font-medium">of these match</span>
        </div>

        {form.conditions.map((c, i) => {
          const ops = operatorsFor(c.field)
          return (
            <div key={i} className="space-y-1">
              <div className="flex flex-col sm:flex-row gap-2">
                <Select
                  value={c.field}
                  onValueChange={(v) => {
                    // A typed value carries over between text fields (from → to, …); size and attachment start fresh
                    const next = newCondition(v as RuleField)
                    const text = (f: RuleField) => f !== "size" && f !== "has_attachment"
                    setCondition(i, text(c.field) && text(next.field) ? { ...next, value: c.value, caseSensitive: c.caseSensitive } : next)
                  }}
                >
                  <SelectTrigger className="h-9 text-xs sm:w-40" aria-label="Field">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LIVE_FIELDS.map((f) => (
                      <SelectItem key={f} value={f}>{FIELD_LABELS[f]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {c.field === "header" && (
                  <Input
                    value={c.header}
                    placeholder="Header name, e.g. List-Id"
                    aria-label="Header name"
                    onChange={(e) => setCondition(i, { header: e.target.value })}
                    className="h-9 text-xs sm:w-44"
                  />
                )}
                {ops.length > 0 && (
                  <Select value={c.op} onValueChange={(v) => setCondition(i, { op: v as ConditionRow["op"] })}>
                    <SelectTrigger className="h-9 text-xs sm:w-40" aria-label="Operator">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ops.map((op) => (
                        <SelectItem key={op} value={op}>{OPERATOR_LABELS[op]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {c.field === "size" ? (
                  <div className="flex gap-2 flex-1">
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      value={c.value}
                      aria-label="Size"
                      onChange={(e) => setCondition(i, { value: e.target.value })}
                      className={cn("h-9 text-xs flex-1", errors[`conditions.${i}`] && "border-destructive")}
                    />
                    <Select value={c.unit} onValueChange={(v) => setCondition(i, { unit: v as ConditionRow["unit"] })}>
                      <SelectTrigger className="h-9 text-xs w-20" aria-label="Unit">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="KB">KB</SelectItem>
                        <SelectItem value="MB">MB</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                ) : c.field === "has_attachment" ? (
                  <Select value={c.value === "false" ? "false" : "true"} onValueChange={(value) => setCondition(i, { value })}>
                    <SelectTrigger className="h-9 text-xs flex-1" aria-label="Has attachment">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="true">yes</SelectItem>
                      <SelectItem value="false">no</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={c.value}
                    placeholder={c.field === "from" || c.field === "to" || c.field === "cc" ? "Address, name or domain" : "Value"}
                    aria-label="Value"
                    onChange={(e) => setCondition(i, { value: e.target.value })}
                    className={cn("h-9 text-xs flex-1", errors[`conditions.${i}`] && "border-destructive")}
                  />
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-9 shrink-0 rounded-lg text-muted-foreground hover:text-destructive"
                  disabled={form.conditions.length === 1}
                  onClick={() => update({ conditions: form.conditions.filter((_, j) => j !== i) })}
                  aria-label="Remove condition"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              {c.field !== "size" && c.field !== "has_attachment" && (
                <div className="flex items-center gap-1.5 pl-0.5">
                  <Checkbox
                    id={`case-${i}`}
                    checked={c.caseSensitive}
                    onCheckedChange={(v) => setCondition(i, { caseSensitive: v === true })}
                  />
                  <Label htmlFor={`case-${i}`} className="text-[11px] sm:text-xs font-normal text-muted-foreground cursor-pointer">Match case</Label>
                </div>
              )}
              <ErrorText>{errors[`conditions.${i}`]}</ErrorText>
            </div>
          )
        })}
        <ErrorText>{errors.conditions}</ErrorText>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 rounded-lg text-xs gap-1"
          disabled={form.conditions.length >= MAX_CONDITIONS}
          onClick={() => update({ conditions: [...form.conditions, newCondition()] })}
        >
          <Plus className="size-3.5" />
          Add condition
        </Button>
      </div>

      {/* Actions */}
      <div className="rounded-xl border border-border/70 bg-card/50 p-3 sm:p-4 space-y-3">
        <p className="text-xs sm:text-sm font-medium">Then</p>
        {form.actions.map((a, i) => forwardingHidden && isSendAction(a.type) ? null : (
          <div key={i} className="space-y-1">
            <div className="flex flex-col sm:flex-row gap-2">
              <Select value={a.type} onValueChange={(v) => setAction(i, newAction(v as RuleActionType))}>
                <SelectTrigger className="h-9 text-xs sm:w-52" aria-label="Action">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {actionChoices(a.type).map((t) => (
                    <SelectItem key={t} value={t}>{ACTION_LABELS[t]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {a.type === "move" && (
                <Select value={a.value || undefined} onValueChange={(value) => setAction(i, { value })}>
                  <SelectTrigger className={cn("h-9 text-xs flex-1", errors[`actions.${i}`] && "border-destructive")} aria-label="Folder">
                    <SelectValue placeholder="Choose a folder" />
                  </SelectTrigger>
                  <SelectContent>
                    {folders.map((f) => (
                      <SelectItem key={f.path} value={f.path}>{f.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {a.type === "label" && (
                labels.length > 0 ? (
                  <Select value={a.value || undefined} onValueChange={(value) => setAction(i, { value })}>
                    <SelectTrigger className={cn("h-9 text-xs flex-1", errors[`actions.${i}`] && "border-destructive")} aria-label="Label">
                      <SelectValue placeholder="Choose a label" />
                    </SelectTrigger>
                    <SelectContent>
                      {labels.map((l) => (
                        <SelectItem key={l.path} value={l.path}>{l.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="flex-1 self-center text-[11px] sm:text-xs text-muted-foreground">
                    No labels yet: add one in Folders and labels.
                  </p>
                )
              )}
              {(a.type === "forward" || a.type === "redirect") && (
                <Input
                  type="email"
                  value={a.value}
                  placeholder="name@example.com"
                  aria-label={a.type === "forward" ? "Forward to address" : "Redirect to address"}
                  onChange={(e) => setAction(i, { value: e.target.value })}
                  className={cn("h-9 text-xs flex-1", errors[`actions.${i}`] && "border-destructive")}
                />
              )}
              {(a.type === "add_flag" || a.type === "remove_flag") && (
                <Input
                  value={a.value}
                  placeholder="Flag or keyword, e.g. $Work"
                  aria-label="Flag"
                  onChange={(e) => setAction(i, { value: e.target.value })}
                  className={cn("h-9 text-xs flex-1", errors[`actions.${i}`] && "border-destructive")}
                />
              )}
              {a.type === "auto_reply" && (
                <Input
                  value={a.subject}
                  placeholder="Reply subject (optional)"
                  aria-label="Auto-reply subject"
                  onChange={(e) => setAction(i, { subject: e.target.value })}
                  className="h-9 text-xs flex-1"
                />
              )}
              {!["move", "label", "forward", "redirect", "auto_reply", "add_flag", "remove_flag"].includes(a.type) && <div className="flex-1" />}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-9 shrink-0 rounded-lg text-muted-foreground hover:text-destructive"
                disabled={form.actions.length === 1}
                onClick={() => update({ actions: form.actions.filter((_, j) => j !== i) })}
                aria-label="Remove action"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
            {a.type === "auto_reply" && (
              <div className="space-y-2">
                <Textarea
                  value={a.value}
                  placeholder="Thanks for your message. I'll get back to you soon."
                  aria-label="Auto-reply text"
                  onChange={(e) => setAction(i, { value: e.target.value })}
                  className={cn("min-h-[90px] text-xs", errors[`actions.${i}`] && "border-destructive")}
                />
                <div className="flex flex-wrap items-center gap-2 text-[11px] sm:text-xs text-muted-foreground">
                  <span>Reply to each sender at most once every</span>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={a.intervalDays}
                    aria-label="Days between replies"
                    onChange={(e) => setAction(i, { intervalDays: e.target.value })}
                    className="h-8 w-16 text-xs"
                  />
                  <span>days. No replies to mailing lists or no-reply senders, or while vacation is on.</span>
                </div>
              </div>
            )}
            {(a.type === "forward" || a.type === "redirect") && (
              <ForwardTargetBadge address={a.value} query={forwardTargets} />
            )}
            {(a.type === "forward" || a.type === "redirect") && (
              <div className="flex items-center gap-1.5 pl-0.5">
                <Checkbox
                  id={`spam-${i}`}
                  checked={a.includeSpam}
                  onCheckedChange={(v) => setAction(i, { includeSpam: v === true })}
                />
                <Label htmlFor={`spam-${i}`} className="text-[11px] sm:text-xs font-normal text-muted-foreground cursor-pointer">
                  Also {a.type === "forward" ? "forward" : "redirect"} mail that ends up in spam
                </Label>
              </div>
            )}
            <ErrorText>{errors[`actions.${i}`]}</ErrorText>
          </div>
        ))}
        {sends && (
          <p className="flex items-start gap-1.5 text-[11px] sm:text-xs text-amber-700 dark:text-amber-400">
            <TriangleAlert className="size-3.5 shrink-0 mt-px" />
            {confirms
              ? "A new address gets an email with a confirmation link when you save. Nothing is forwarded until the link is clicked."
              : "The address isn't verified: check it's right and that its owner wants this mail."}{" "}
            Forwarded mail counts against your sending limits.
            {form.actions.some((a) => a.type === "redirect") && " Redirected messages are moved to your Trash."}
          </p>
        )}
        <ErrorText>{errors.actions}</ErrorText>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 rounded-lg text-xs gap-1"
          disabled={form.actions.length >= MAX_ACTIONS + 1 || offeredActions.every((t) => usedActions.has(t))}
          onClick={() => {
            const free = offeredActions.find((t) => !usedActions.has(t))
            if (free) update({ actions: [...form.actions, newAction(free)] })
          }}
        >
          <Plus className="size-3.5" />
          Add action
        </Button>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
        <div>
          {onTest && (
            <Button type="button" variant="outline" size="sm" className="rounded-xl h-9 text-xs sm:text-sm" onClick={() => onTest(form)}>
              Test this rule
            </Button>
          )}
        </div>
        <div className="flex gap-2 justify-end">
          <Button type="button" variant="ghost" size="sm" className="rounded-xl h-9 text-xs sm:text-sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" size="sm" className="rounded-xl h-9 px-5 text-xs sm:text-sm" disabled={saving} onClick={submit}>
            {saving ? "Saving…" : "Save rule"}
          </Button>
        </div>
      </div>
    </div>
  )
}
