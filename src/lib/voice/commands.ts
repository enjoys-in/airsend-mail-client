/**
 * Voice commands: a whole utterance that is a short command ("open inbox", "go to trash", "new email") is done
 * instead of typed. Only the whole utterance counts, so a dictated sentence that mentions the inbox stays text.
 *
 * No React and no "@/" imports: the unit test (commands.test.ts) runs this file as is.
 */
import { canonicalSystemPath } from "../mail/mailbox-aliases"

export type VoiceCommand =
  | { kind: "navigate"; path: string; label: string }
  | { kind: "compose"; label: string }

/** App pages by the words people say for them. */
const PAGES: Record<string, { path: string; label: string }> = {
  settings: { path: "/v2/u/settings", label: "Settings" },
  calendar: { path: "/v2/calender", label: "Calendar" },
  files: { path: "/v2/files", label: "Files" },
  drive: { path: "/v2/files", label: "Files" },
  workspace: { path: "/v2/workspace", label: "Workspace" },
  chat: { path: "/v2/workspace", label: "Workspace" },
  meet: { path: "/v2/meet", label: "Meet" },
  meetings: { path: "/v2/meet", label: "Meet" },
  scheduled: { path: "/v2/u/scheduled", label: "Scheduled" },
}

/** Trimmed, lower case, without punctuation, single spaces. */
export function normalizeUtterance(text: string | null | undefined): string {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
}

const OPEN = "(?:please )?(?:open|go to|goto|show|show me|switch to|take me to|navigate to)"
const FILLER = "(?:my |the )?"
const OPEN_RE = new RegExp(`^${OPEN} ${FILLER}(.+?)(?: folder| mailbox| mails?| emails?| page)?(?: please)?$`)
const COMPOSE_RE = /^(?:please )?(?:new (?:e-?mail|mail|message)|compose(?: (?:an? )?(?:new )?(?:e-?mail|mail|message))?|write (?:an? )?(?:new )?(?:e-?mail|mail|message)|start (?:an? )?(?:new )?(?:e-?mail|mail|message))(?: please)?$/

/** The command a whole utterance is, or null when it is text to type. */
export function parseVoiceCommand(text: string | null | undefined): VoiceCommand | null {
  const said = normalizeUtterance(text)
  // Commands are short; longer speech is dictation
  if (!said || said.split(" ").length > 7) return null
  if (COMPOSE_RE.test(said)) return { kind: "compose", label: "New email" }
  const target = OPEN_RE.exec(said)?.[1]?.trim()
  if (!target) return null
  const mailbox = canonicalSystemPath(target) ?? canonicalSystemPath(target.replace(/s$/, ""))
  if (mailbox) return { kind: "navigate", path: `/v2/u/mail/${mailbox}`, label: mailboxLabel(mailbox) }
  const page = PAGES[target] ?? PAGES[target.replace(/s$/, "")]
  return page ? { kind: "navigate", ...page } : null
}

function mailboxLabel(path: string): string {
  return path === "deleted" ? "Trash" : path.charAt(0).toUpperCase() + path.slice(1)
}

/** What the user can say, for the settings page. */
export const VOICE_COMMAND_EXAMPLES = [
  "Open inbox",
  "Go to sent",
  "Open drafts",
  "Show trash",
  "Open spam",
  "Open archive",
  "New email",
  "Open calendar",
  "Open settings",
] as const
