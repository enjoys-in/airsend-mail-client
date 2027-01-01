/**
 * The rule builder's form state and its conversion to and from the API's MailRule. No React, no I/O, so
 * rule-form.test.ts runs it with node.
 */
import type {
  MailRule,
  MailRuleInput,
  RuleAction,
  RuleActionType,
  RuleCondition,
  RuleField,
  RuleOperator,
} from "@/lib/types/mail-rules"

export interface ConditionRow {
  field: RuleField
  header: string
  op: RuleOperator
  value: string
  /** For size: the value's unit. */
  unit: "KB" | "MB"
  /** Text fields: match case. */
  caseSensitive: boolean
}

export interface ActionRow {
  type: RuleActionType
  /** move: folder path; label: label path; forward/redirect: address; auto_reply: body; add/remove_flag: flag. */
  value: string
  /** auto_reply: subject. */
  subject: string
  /** auto_reply: days between two replies to one sender. */
  intervalDays: string
  /** forward/redirect: also mail that ends up in spam. */
  includeSpam: boolean
}

export interface RuleForm {
  id: string
  name: string
  enabled: boolean
  match: "all" | "any"
  conditions: ConditionRow[]
  actions: ActionRow[]
}

export const FIELD_LABELS: Record<RuleField, string> = {
  from: "From",
  to: "To",
  cc: "Cc",
  subject: "Subject",
  body: "Body",
  header: "Header",
  has_attachment: "Has attachment",
  size: "Size",
}

export const OPERATOR_LABELS: Record<RuleOperator, string> = {
  contains: "contains",
  not_contains: "doesn't contain",
  is: "is",
  starts_with: "starts with",
  ends_with: "ends with",
  over: "is over",
  under: "is under",
}

export const ACTION_LABELS: Record<RuleActionType, string> = {
  move: "Move to folder",
  label: "Add label",
  mark_read: "Mark as read",
  mark_unread: "Mark as unread",
  star: "Star",
  important: "Mark as important",
  trash: "Move to trash",
  spam: "Mark as spam",
  never_spam: "Never send to spam",
  forward: "Forward a copy to",
  redirect: "Redirect to",
  auto_reply: "Auto-reply",
  add_flag: "Add flag",
  remove_flag: "Remove flag",
  stop: "Stop processing more rules",
}

const TEXT_OPERATORS: RuleOperator[] = ["contains", "not_contains", "is", "starts_with", "ends_with"]
const SIZE_OPERATORS: RuleOperator[] = ["over", "under"]

/** The operators a field takes (has_attachment takes none). */
export function operatorsFor(field: RuleField): RuleOperator[] {
  if (field === "size") return SIZE_OPERATORS
  if (field === "has_attachment") return []
  return TEXT_OPERATORS
}

/** Actions a rule may take more than once (up to MAX_SEND_TARGETS between them). */
export const REPEATABLE_ACTIONS = new Set<RuleActionType>(["forward", "redirect", "add_flag", "remove_flag"])
/** Actions that decide where the message ends up: a rule takes at most one. */
const PLACEMENT_ACTIONS = new Set<RuleActionType>(["move", "trash", "spam", "redirect"])
const SEND_ACTIONS = new Set<RuleActionType>(["forward", "redirect"])

export const MAX_CONDITIONS = 20
export const MAX_ACTIONS = 10
export const MAX_SEND_TARGETS = 3
export const MAX_NAME = 100
export const DEFAULT_INTERVAL_DAYS = 7

const UNIT_BYTES = { KB: 1024, MB: 1024 * 1024 } as const

const EMAIL_RE = /^[^\s@<>(),;:"[\]]+@[^\s@<>(),;:"[\]]+\.[a-z]{2,}$/i
export const isEmailAddress = (value: string) => EMAIL_RE.test(value.trim())

export const newCondition = (field: RuleField = "from"): ConditionRow => ({
  field,
  header: "",
  op: field === "size" ? "over" : "contains",
  value: field === "has_attachment" ? "true" : "",
  unit: "KB",
  caseSensitive: false,
})

export const newAction = (type: RuleActionType = "move"): ActionRow => ({
  type,
  value: "",
  subject: "",
  intervalDays: String(DEFAULT_INTERVAL_DAYS),
  includeSpam: false,
})

export function emptyRuleForm(): RuleForm {
  return { id: "", name: "", enabled: true, match: "all", conditions: [newCondition()], actions: [newAction()] }
}

/** The bare address in "Name <a@b.com>" (or the input, trimmed). */
export function bareAddress(value: string): string {
  const angle = /<([^>]+)>/.exec(value)
  return (angle ? angle[1] : value).trim()
}

/** A new rule from a message ("Create rule from this message"): its sender and subject as conditions. */
export function ruleFormFromMessage(from?: string | null, subject?: string | null): RuleForm {
  const form = emptyRuleForm()
  const conditions: ConditionRow[] = []
  const sender = from ? bareAddress(from) : ""
  const topic = subject?.trim() ?? ""
  if (sender) conditions.push({ ...newCondition("from"), op: "is", value: sender })
  if (topic) conditions.push({ ...newCondition("subject"), value: topic })
  if (conditions.length) form.conditions = conditions
  form.name = sender ? `Mail from ${sender}` : topic ? `Subject: ${topic}` : ""
  return form
}

type TextOperator = Extract<RuleCondition, { field: "from" }>["op"]
const isTextOperator = (op: RuleOperator): op is TextOperator => TEXT_OPERATORS.includes(op)

function toCondition(row: ConditionRow): RuleCondition {
  if (row.field === "has_attachment") return { field: "has_attachment", value: row.value === "false" ? "false" : "true" }
  if (row.field === "size") {
    const bytes = Math.round(Number(row.value) * UNIT_BYTES[row.unit])
    return { field: "size", op: row.op === "under" ? "under" : "over", value: bytes }
  }
  const condition: RuleCondition = { field: row.field, op: isTextOperator(row.op) ? row.op : "contains", value: row.value.trim() }
  if (row.field === "header") condition.header = row.header.trim()
  if (row.caseSensitive) condition.case_sensitive = true
  return condition
}

const intervalOf = (row: ActionRow) => Math.round(Number(row.intervalDays) || DEFAULT_INTERVAL_DAYS)

function toAction(row: ActionRow): RuleAction {
  switch (row.type) {
    case "move": return { type: "move", folder: row.value }
    case "label": return { type: "label", label: row.value }
    case "forward":
    case "redirect": {
      const to = row.value.trim()
      return row.includeSpam ? { type: row.type, to, include_spam: true } : { type: row.type, to }
    }
    case "auto_reply": {
      const subject = row.subject.trim()
      return { type: "auto_reply", ...(subject && { subject }), body: row.value, interval_days: intervalOf(row) }
    }
    case "add_flag":
    case "remove_flag": return { type: row.type, flag: row.value.trim() }
    default: return { type: row.type } as RuleAction
  }
}

/** The form as the API's rule. "Stop processing" is the rule's stop flag; a new rule has no id (the server gives it one). */
export function formToRule(form: RuleForm): MailRuleInput {
  const rule: MailRuleInput = {
    name: form.name.trim(),
    enabled: form.enabled,
    match: form.match,
    conditions: form.conditions.map(toCondition),
    actions: form.actions.filter((a) => a.type !== "stop").map(toAction),
    stop: form.actions.some((a) => a.type === "stop"),
  }
  return form.id ? { id: form.id, ...rule } : rule
}

/** Bytes as the form shows them: MB when whole megabytes, otherwise KB. */
function sizeRow(bytes: number): Pick<ConditionRow, "value" | "unit"> {
  if (bytes > 0 && bytes % UNIT_BYTES.MB === 0) return { value: String(bytes / UNIT_BYTES.MB), unit: "MB" }
  const kb = bytes / UNIT_BYTES.KB
  return { value: String(Number.isInteger(kb) ? kb : Number(kb.toFixed(2))), unit: "KB" }
}

function toActionRow(a: RuleAction): ActionRow {
  const row = newAction(a.type)
  switch (a.type) {
    case "move": return { ...row, value: a.folder }
    case "label": return { ...row, value: a.label }
    case "forward":
    case "redirect": return { ...row, value: a.to, includeSpam: !!a.include_spam }
    case "auto_reply":
      return { ...row, value: a.body, subject: a.subject ?? "", intervalDays: String(a.interval_days ?? DEFAULT_INTERVAL_DAYS) }
    case "add_flag":
    case "remove_flag": return { ...row, value: a.flag }
    default: return row
  }
}

/** An API rule back into the form (edit). A "stop" action or the stop flag both become the stop row, last. */
export function ruleToForm(rule: MailRule): RuleForm {
  const actions = (rule.actions ?? []).filter((a) => a.type !== "stop").map(toActionRow)
  if (rule.stop || (rule.actions ?? []).some((a) => a.type === "stop")) actions.push(newAction("stop"))
  return {
    id: rule.id,
    name: rule.name,
    enabled: rule.enabled !== false,
    match: rule.match === "any" ? "any" : "all",
    conditions: (rule.conditions ?? []).map((c) => {
      const row = newCondition(c.field)
      if (c.field === "size") return { ...row, op: c.op === "under" ? "under" : "over", ...sizeRow(Number(c.value) || 0) }
      if (c.field === "has_attachment") return { ...row, value: c.value === "false" ? "false" : "true" }
      return { ...row, header: c.header ?? "", op: c.op ?? "contains", value: c.value ?? "", caseSensitive: !!c.case_sensitive }
    }),
    actions: actions.length ? actions : [newAction()],
  }
}

/** A copy to create as a new rule, named "<name> (copy)" (or "(copy 2)", …). */
export function duplicateRule(rule: MailRule, existingNames: string[]): MailRuleInput {
  const taken = new Set(existingNames.map((n) => n.toLowerCase()))
  let name = `${rule.name} (copy)`.slice(0, MAX_NAME)
  for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${rule.name.slice(0, MAX_NAME - 12)} (copy ${i})`
  const { id: _id, ...rest } = rule // eslint-disable-line @typescript-eslint/no-unused-vars
  return { ...rest, name, conditions: rule.conditions.map((c) => ({ ...c })), actions: rule.actions.map((a) => ({ ...a })) }
}

export type FormErrors = Partial<Record<"name" | "conditions" | "actions" | `conditions.${number}` | `actions.${number}`, string>>

/** What stops the form from being saved ({} when it can be). `otherNames`: the other rules' names. */
export function validateRuleForm(form: RuleForm, otherNames: string[] = []): FormErrors {
  const errors: FormErrors = {}
  const name = form.name.trim()
  if (!name) errors.name = "Give the rule a name"
  else if (name.length > MAX_NAME) errors.name = `Keep the name under ${MAX_NAME + 1} characters`
  else if (otherNames.some((n) => n.trim().toLowerCase() === name.toLowerCase())) errors.name = "Another rule has this name"

  if (form.conditions.length === 0) errors.conditions = "Add at least one condition"
  else if (form.conditions.length > MAX_CONDITIONS) errors.conditions = `A rule takes at most ${MAX_CONDITIONS} conditions`
  form.conditions.forEach((c, i) => {
    if (c.field === "has_attachment") return
    if (c.field === "header" && !c.header.trim()) errors[`conditions.${i}`] = "Enter the header's name"
    else if (c.field === "size") {
      const n = Number(c.value)
      if (!c.value.trim() || !Number.isFinite(n) || n <= 0) errors[`conditions.${i}`] = "Enter a size above 0"
    } else if (!c.value.trim()) errors[`conditions.${i}`] = "Enter a value"
  })

  const runnable = form.actions.filter((a) => a.type !== "stop")
  if (form.actions.length === 0) errors.actions = "Add at least one action"
  else if (runnable.length === 0) errors.actions = "Add an action besides stopping"
  else if (runnable.length > MAX_ACTIONS) errors.actions = `A rule takes at most ${MAX_ACTIONS} actions`
  else if (form.actions.filter((a) => SEND_ACTIONS.has(a.type)).length > MAX_SEND_TARGETS)
    errors.actions = `A rule forwards or redirects to at most ${MAX_SEND_TARGETS} addresses`
  else if (form.actions.filter((a) => PLACEMENT_ACTIONS.has(a.type) && a.type !== "redirect").length > 1)
    errors.actions = "Choose only one of move, trash or spam"
  else if (form.actions.some((a) => a.type === "redirect") && form.actions.some((a) => a.type === "move" || a.type === "spam"))
    errors.actions = "A redirected message goes to the trash: don't also move it or mark it as spam"
  else if (form.actions.some((a) => a.type === "spam") && form.actions.some((a) => a.type === "never_spam"))
    errors.actions = "A rule can't both mark as spam and never send to spam"
  else if (form.actions.some((a) => a.type === "mark_read") && form.actions.some((a) => a.type === "mark_unread"))
    errors.actions = "Choose mark as read or mark as unread, not both"
  form.actions.forEach((a, i) => {
    if (a.type === "move" && !a.value) errors[`actions.${i}`] = "Choose a folder"
    if (a.type === "label" && !a.value.trim()) errors[`actions.${i}`] = "Choose a label"
    if ((a.type === "forward" || a.type === "redirect") && !isEmailAddress(a.value)) errors[`actions.${i}`] = "Enter a valid email address"
    if ((a.type === "add_flag" || a.type === "remove_flag") && !a.value.trim()) errors[`actions.${i}`] = "Enter the flag"
    if (a.type === "auto_reply") {
      const days = Number(a.intervalDays)
      if (!a.value.trim()) errors[`actions.${i}`] = "Write the reply"
      else if (!Number.isInteger(days) || days < 1 || days > 30) errors[`actions.${i}`] = "Reply at most once every 1 to 30 days"
    }
  })
  const targets = new Set<string>()
  form.actions.forEach((a, i) => {
    if (!SEND_ACTIONS.has(a.type)) return
    const target = a.value.trim().toLowerCase()
    if (target && targets.has(target) && !errors[`actions.${i}`]) errors[`actions.${i}`] = "This address is already in the rule"
    targets.add(target)
  })
  return errors
}

const fmtBytes = (bytes: number) => {
  const { value, unit } = sizeRow(bytes)
  return `${value} ${unit}`
}

export function describeCondition(c: RuleCondition): string {
  if (c.field === "has_attachment") return c.value === "false" ? "has no attachment" : "has an attachment"
  if (c.field === "size") return `size ${OPERATOR_LABELS[c.op ?? "over"]} ${fmtBytes(Number(c.value) || 0)}`
  const field = c.field === "header" ? `header "${c.header ?? ""}"` : FIELD_LABELS[c.field].toLowerCase()
  return `${field} ${OPERATOR_LABELS[c.op ?? "contains"]} "${c.value ?? ""}"${c.case_sensitive ? " (match case)" : ""}`
}

export function describeAction(a: RuleAction, folderLabel: (path: string) => string = (p) => p): string {
  switch (a.type) {
    case "move": return `move to ${folderLabel(a.folder)}`
    case "label": return `label "${a.label}"`
    case "forward": return `forward a copy to ${a.to}`
    case "redirect": return `redirect to ${a.to}`
    case "auto_reply": return a.subject ? `auto-reply "${a.subject}"` : "auto-reply"
    case "add_flag": return `add flag ${a.flag}`
    case "remove_flag": return `remove flag ${a.flag}`
    default: return ACTION_LABELS[a.type].toLowerCase()
  }
}

/** Whether an action sends the mail on to another address (forward, redirect). */
export const isSendAction = (type: RuleActionType) => SEND_ACTIONS.has(type)

/**
 * "If from contains "x" and subject is "y": move to Archive, mark as read, then stop". hideForwards: leaves out the
 * forwards and redirects (an organization member, whose admin manages forwarding, isn't shown them).
 */
export function describeRule(
  rule: MailRuleInput,
  folderLabel?: (path: string) => string,
  options: { hideForwards?: boolean } = {},
): string {
  const join = rule.match === "any" ? " or " : " and "
  const when = rule.conditions.length ? rule.conditions.map(describeCondition).join(join) : "any mail"
  const actions = rule.actions
    .filter((a) => a.type !== "stop" && !(options.hideForwards && SEND_ACTIONS.has(a.type)))
    .map((a) => describeAction(a, folderLabel))
  const stops = rule.stop || rule.actions.some((a) => a.type === "stop")
  return `If ${when}: ${actions.length ? actions.join(", ") : "what your organization admin set"}${stops ? ", then stop" : ""}`
}

/** Moves the item at `from` to `to` (drag to reorder). */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}
