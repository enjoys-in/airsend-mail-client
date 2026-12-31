/**
 * Mail rules as the API stores and runs them (/api/v1/mail-rules). The list is ordered: rules[0] runs first, a
 * disabled rule is skipped, and a rule with `stop` ends the run. At intake blocked senders are rejected, allowed
 * senders skip the spam filter, then the rules run, then vacation.
 */

export type RuleField = "from" | "to" | "cc" | "subject" | "body" | "header" | "has_attachment" | "size"

export type RuleOperator = "contains" | "not_contains" | "is" | "starts_with" | "ends_with" | "over" | "under"

/**
 * One test on the message. Text tests ignore case unless case_sensitive; from/to/cc match the bare address or
 * "Name <a@b>" ("is" compares the bare address); size is bytes; has_attachment is "true" (default) or "false".
 */
export type RuleCondition =
  | {
      field: "from" | "to" | "cc" | "subject" | "body" | "header"
      op: "contains" | "not_contains" | "is" | "starts_with" | "ends_with"
      value: string
      /** Required for field "header". */
      header?: string
      case_sensitive?: boolean
    }
  | { field: "size"; op: "over" | "under"; value: number | string }
  | { field: "has_attachment"; value?: "true" | "false" }

export type RuleAction =
  | { type: "move"; folder: string }
  | { type: "label"; label: string }
  | { type: "mark_read" }
  | { type: "mark_unread" }
  | { type: "star" }
  | { type: "important" }
  | { type: "trash" }
  | { type: "spam" }
  | { type: "never_spam" }
  /** Keeps the message and resends a copy (not for mail that ends up in spam unless include_spam). */
  | { type: "forward"; to: string; include_spam?: boolean }
  /** Like forward, but the local copy goes to the trash. */
  | { type: "redirect"; to: string; include_spam?: boolean }
  /** At most one reply per sender per interval_days (1–30, default 7); not while vacation is on. */
  | { type: "auto_reply"; subject?: string; body: string; interval_days?: number }
  | { type: "add_flag"; flag: string }
  | { type: "remove_flag"; flag: string }
  | { type: "stop" }

export type RuleActionType = RuleAction["type"]

export interface MailRule {
  id: string
  /** 1–100 characters. */
  name: string
  enabled: boolean
  match: "all" | "any"
  /** 1–20. */
  conditions: RuleCondition[]
  /** 1–10. */
  actions: RuleAction[]
  /** Skip the rules after this one when it matches. */
  stop: boolean
}

/** A rule to create (the server assigns the id) or to test unsaved. */
export type MailRuleInput = Omit<MailRule, "id"> & { id?: string }

/** A message to test a rule against when no stored message is chosen. */
export interface RuleSampleMessage {
  from: string
  to: string
  cc: string
  subject: string
  body: string
  headers?: Record<string, string>
  size?: number
  has_attachment?: boolean
}

export interface RuleTestResult {
  matched: boolean
  /** One entry per condition, in the rule's order. supported: false when it can't be checked (headers of a stored message). */
  conditions: { index: number; matched: boolean; supported?: boolean }[]
  /** The actions that would run (empty when the rule does not match). */
  actions: RuleAction[]
  /** The rule would stop the rules after it. */
  stopped?: boolean
}

export interface RuleApplyJob {
  status: "queued" | "running" | "done" | "failed"
  processed: number
  total: number
  matched: number
  changed?: number
  /** Actions never run on existing mail (forward, redirect, auto_reply). */
  skipped_actions?: string[]
  error?: string
}

/** The vacation responder (GET/PUT /api/v1/vacation). active: on right now (enabled, a message, inside the window). */
export interface VacationState {
  enabled: boolean
  subject: string
  message: string
  /** ISO 8601 or YYYY-MM-DD; "" leaves that end open. */
  startDate: string
  endDate: string
  active: boolean
}

/** The domain's catch-all as a mailbox sees it (GET /api/v1/catch-all). */
export interface CatchAllStatus {
  domain: string
  enabled: boolean
  mailbox: string | null
  is_this_mailbox: boolean
  /** The owner may make this mailbox the catch-all, or stop it (their organization admin allows it). */
  can_set?: boolean
}
