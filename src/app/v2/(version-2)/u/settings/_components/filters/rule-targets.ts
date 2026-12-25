"use client"

import { useMemo } from "react"
import { useMailStore } from "@/store/mails"
import type { RuleActionType, RuleField } from "@/lib/types/mail-rules"
import { canonicalMailboxPath, canonicalSystemPath, SYSTEM_MAILBOX_LABELS } from "@/lib/mail/mailbox-aliases"

/** The condition fields the mail server evaluates. */
export const LIVE_FIELDS: RuleField[] = ["from", "to", "cc", "subject", "body", "header", "has_attachment", "size"]

/** The actions the picker offers, in its order (the server also runs add_flag / remove_flag, kept when editing). */
export const LIVE_ACTIONS: RuleActionType[] = [
  "move",
  "label",
  "mark_read",
  "mark_unread",
  "star",
  "important",
  "trash",
  "spam",
  "never_spam",
  "forward",
  "redirect",
  "auto_reply",
  "stop",
]

/** Canonical server paths (trash is "deleted", junk is "spam") → display label (lib/mail/mailbox-aliases). */
export const SYSTEM_FOLDER_LABELS: Record<string, string> = { ...SYSTEM_MAILBOX_LABELS }
/** Mailboxes a rule never moves mail into (canonical paths); trash and spam have their own actions. */
const NOT_TARGETS = new Set(["sent", "drafts", "outbox", "snoozed", "scheduled", "deleted", "spam"])

export interface RuleTarget {
  path: string
  label: string
}

/**
 * Folders a rule can move mail to and labels it can add: the sidebar's lists, read from this device
 * (components/common/MailboxListsSync), never fetched here.
 */
export function useRuleTargets() {
  const mailboxes = useMailStore((s) => s.all_mailbox)
  const userFolders = useMailStore((s) => s.all_folders)
  const userLabels = useMailStore((s) => s.all_labels)

  const folders = useMemo<RuleTarget[]>(() => {
    const seen = new Set<string>()
    const out: RuleTarget[] = []
    const add = (raw: string | undefined, label: string | undefined) => {
      // "Junk" / "Trash" are the Spam / Trash mailboxes: one entry, by the system path
      const path = canonicalMailboxPath(raw)
      const key = path?.toLowerCase()
      if (!path || !key || seen.has(key) || NOT_TARGETS.has(key)) return
      seen.add(key)
      out.push({ path, label: SYSTEM_FOLDER_LABELS[key] ?? label ?? path })
    }
    add("inbox", "Inbox")
    add("archive", "Archive")
    for (const m of mailboxes ?? []) add(m.path, m.title)
    for (const f of userFolders ?? []) add(f.path, f.title)
    return out
  }, [mailboxes, userFolders])

  const labels = useMemo<RuleTarget[]>(
    () => (userLabels ?? []).filter((l) => l.path).map((l) => ({ path: l.path, label: l.title || l.path })),
    [userLabels],
  )

  return { folders, labels }
}

/** A folder path's display name ("deleted" and "trash" → "Trash", "junk" → "Spam"). */
export function folderDisplayName(path: string, folders: RuleTarget[]): string {
  const system = canonicalSystemPath(path)
  return (system && SYSTEM_FOLDER_LABELS[system]) ?? folders.find((f) => f.path === path)?.label ?? path
}
