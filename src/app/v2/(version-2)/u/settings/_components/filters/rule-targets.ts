"use client"

import { useEffect, useMemo } from "react"
import { useMailStore } from "@/store/mails"
import { useAppSelector } from "@/store/hooks"
import { syncFolderLabels } from "@/db/mailbox-sync"
import { MailLablesType } from "@/lib/types/MailBoxListResponse.interface"
import { sortById } from "@/lib/mail/mailbox-rows"
import type { RuleActionType, RuleField } from "@/lib/types/mail-rules"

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

/** Canonical server paths (trash is "deleted", junk is "spam") → display label. */
export const SYSTEM_FOLDER_LABELS: Record<string, string> = { inbox: "Inbox", archive: "Archive", spam: "Spam", deleted: "Trash" }
/** Mailboxes a rule never moves mail into; trash and spam have their own actions. */
const NOT_TARGETS = new Set(["sent", "drafts", "outbox", "snoozed", "scheduled", "deleted", "spam", "trash", "junk"])

export interface RuleTarget {
  path: string
  label: string
}

/**
 * Folders a rule can move mail to and labels it can add: the sidebar's lists (stored on this device), refreshed
 * from the folders API when the settings page opens without them.
 */
export function useRuleTargets() {
  const email = useAppSelector((s) => s.accounts.currAccount?.email) ?? null
  const mailboxes = useMailStore((s) => s.all_mailbox)
  const userFolders = useMailStore((s) => s.all_folders)
  const userLabels = useMailStore((s) => s.all_labels)

  useEffect(() => {
    if (!email || (mailboxes?.length && userFolders && userLabels)) return
    let cancelled = false
    void syncFolderLabels(email)
      .then((answer) => {
        if (cancelled || !answer) return
        // By id, as the sidebar shows them (the API answers by title)
        const result = sortById(answer)
        const store = useMailStore.getState()
        store.setAllMailbox(result.filter((item) => item.type === MailLablesType.MAILBOX))
        store.setAllLabels(result.filter((item) => item.type === MailLablesType.LABEL))
        store.setAllFolders(result.filter((item) => item.type === MailLablesType.FOLDER))
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [email, mailboxes?.length, userFolders, userLabels])

  const folders = useMemo<RuleTarget[]>(() => {
    const seen = new Set<string>()
    const out: RuleTarget[] = []
    const add = (path: string | undefined, label: string | undefined) => {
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

/** A folder path's display name ("deleted" → "Trash"). */
export function folderDisplayName(path: string, folders: RuleTarget[]): string {
  return SYSTEM_FOLDER_LABELS[path.toLowerCase()] ?? folders.find((f) => f.path === path)?.label ?? path
}
