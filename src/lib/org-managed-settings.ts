// What an organization member (or guest) may change in their own settings: everything their organization admin does
// not set in h-panel (Organization › mailbox › settings). The API applies the same rule
// (airsend-api AccountSettingsColumns: SAFE_ORG_SETTINGS_KEYS, ORG_MANAGED_JSON_KEYS); no React here.

/** Settings columns the member writes whole: look, signatures, composing, folders, blocked and allowed senders. */
export const MEMBER_SETTINGS_COLUMNS: ReadonlySet<string> = new Set([
  "personalization",
  "signatures",
  "composing",
  "folders_settings",
  "blocked_sent_domain",
  "allowed_senders",
  "blocked_recepient_domain",
])

/**
 * Columns shared at key level: the keys listed are the admin's (the h-panel page's fields), the column's other keys
 * stay the member's (email_settings.blocked_action, email_privacy's trusted senders and favicons, calender_config's
 * calendar list and address books, display.settings).
 */
export const ORG_MANAGED_SETTING_KEYS: Readonly<Record<string, ReadonlySet<string>>> = {
  email_settings: new Set([
    "autoShowImages", "keepMessages", "excludeSpam", "confirmLinks", "conversationGrouping", "autoDeleteUnwanted",
    "secure_email_enabled", "monthly_limit", "thresold_limit", "email_footer", "system_email", "system_email_reply",
  ]),
  email_privacy: new Set(["autoShowImages", "block_email_tracking"]),
  display: new Set(["showMeetings", "showRightSidebar", "showCalendar", "showQuota"]),
  calender_config: new Set(["enable_calender", "calender_sync_interval", "notifications", "sharing"]),
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value)

/**
 * Whether an organization member's save of `path` ("email_privacy", or a nested "imap_config.enable_imap") may go
 * ahead: a member column; aliases when their admin lets them add aliases; a shared column whose admin keys it leaves
 * as they are (`current`: the stored column; a key the store doesn't have yet is not compared). Anything else is the
 * admin's.
 */
export function memberMayWriteSetting(
  path: string,
  next: unknown,
  current: unknown,
  options: { aliasesAllowed?: boolean } = {},
): boolean {
  const [column, ...rest] = path.replace(/^settings\./, "").split(".")
  if (MEMBER_SETTINGS_COLUMNS.has(column)) return true
  if (column === "aliases") return !!options.aliasesAllowed && rest.length === 0
  const managed = ORG_MANAGED_SETTING_KEYS[column]
  if (!managed) return false
  // A nested path writes one key of the column
  if (rest.length > 0) return !managed.has(rest[0])
  if (!isObject(next)) return false
  const stored = isObject(current) ? current : {}
  return [...managed].every((key) => stored[key] === undefined || !(key in next) || same(next[key], stored[key]))
}
