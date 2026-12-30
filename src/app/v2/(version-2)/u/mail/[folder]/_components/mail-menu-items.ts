// ============================================================================
// The mail menu, shared by the list's right-click menu (EmailContextMenu) and
// the opened message's "more" menu (MailDropdown). Each renders it with its
// own primitives; every entry runs through lib/mail/mail-actions.
// ============================================================================

import { useMemo, type ElementType } from "react";
import {
  AlarmClockOff,
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Bell,
  BellOff,
  CheckSquare,
  Clock,
  Download,
  ExternalLink,
  FileCode,
  FolderInput,
  ListFilter,
  Forward,
  Inbox,
  Mail,
  MailMinus,
  UserCheck,
  MailCheck,
  MailOpen,
  MailWarning,
  Pin,
  Printer,
  Reply,
  ReplyAll,
  Star,
  Tag,
  Trash2,
  Undo2,
  UserX,
} from "lucide-react";

import type { GetAllMailsPayload } from "@/lib/types/mail.interface";
import type { MailActionRequest } from "@/lib/mail/mail-actions";
import { useMailStore } from "@/store/mails";
import { canonicalMailboxPath, mailboxTitle } from "@/lib/mail/mailbox-aliases";
import { CATEGORY_LABELS, MAIL_CATEGORIES, canUnsubscribe, categoryOf, isCategorizedFolder } from "@/lib/mail/mail-categories";

export type MailMenuRequest = Omit<MailActionRequest, "message_id">;

export type MailMenuEntry =
  | {
      type: "item";
      key: string;
      label: string;
      icon: ElementType;
      request: MailMenuRequest;
      shortcut?: string;
      danger?: boolean;
      /** Toggle that is on (star, pin, important): its icon is drawn in `activeColor` */
      active?: boolean;
      activeColor?: string;
    }
  | {
      type: "sub";
      key: string;
      label: string;
      icon: ElementType;
      items: { key: string; label: string; request: MailMenuRequest; checked?: boolean }[];
    }
  | { type: "separator"; key: string };

export interface MoveTarget {
  path: string;
  title: string;
}

export interface MailLabel {
  path: string;
  title: string;
}

/** RFC3339 for `days` from today at `hour`:00 local time. */
function at(days: number, hour: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

/** Quick snooze times: later today (until 5 pm), tomorrow morning, next Monday morning, or a picked time. */
function snoozeOptions(): { key: string; label: string; request: MailMenuRequest }[] {
  const now = new Date();
  const daysToMonday = ((8 - now.getDay()) % 7) || 7;
  return [
    ...(now.getHours() < 17 ? [{ key: "later", label: "Later today (6 PM)", request: { action: "snooze", until: at(0, 18) } }] : []),
    { key: "tomorrow", label: "Tomorrow (8 AM)", request: { action: "snooze", until: at(1, 8) } },
    { key: "next_week", label: "Next week (Mon 8 AM)", request: { action: "snooze", until: at(daysToMonday, 8) } },
    { key: "pick", label: "Pick date & time…", request: { action: "snooze" } },
  ];
}

/** Used when the folder list has not loaded yet. Trash is "deleted", Spam/Junk is "spam". */
export const DEFAULT_MOVE_TARGETS: MoveTarget[] = [
  { title: "Inbox", path: "inbox" },
  { title: "Archive", path: "archive" },
  { title: "Spam", path: "spam" },
  { title: "Trash", path: "deleted" },
];

export function buildMailMenu({
  mail,
  folder,
  moveTargets,
  labels,
  categories = false,
}: {
  mail: GetAllMailsPayload;
  /** Folder on screen (canonical path) */
  folder: string;
  moveTargets: MoveTarget[];
  labels: MailLabel[];
  /** Inbox categories are on (folders_settings.inbox_categories not "off"): the Category submenu, in the inbox. */
  categories?: boolean;
}): MailMenuEntry[] {
  const tags = new Set(mail.tags ?? []);
  // "trash" / "junk" on screen are the Trash and Spam mailboxes
  const current = canonicalMailboxPath(folder).toLowerCase();
  // Snoozing needs a time, so the snoozed folder is not a move target. One entry per mailbox: an alias path
  // ("trash") is the system one ("deleted").
  const seen = new Set<string>();
  const targets = (moveTargets.length ? moveTargets : DEFAULT_MOVE_TARGETS)
    .map((t) => ({ ...t, path: canonicalMailboxPath(t.path) }))
    .filter((t) => {
      const path = t.path.toLowerCase();
      if (path === current || path === "snoozed" || seen.has(path)) return false;
      seen.add(path);
      return true;
    });
  const sep = (key: string): MailMenuEntry => ({ type: "separator", key });

  return [
    { type: "item", key: "reply", label: "Reply", icon: Reply, shortcut: "R", request: { action: "reply" } },
    { type: "item", key: "reply_all", label: "Reply all", icon: ReplyAll, shortcut: "⇧R", request: { action: "reply_all" } },
    { type: "item", key: "forward", label: "Forward", icon: Forward, shortcut: "F", request: { action: "forward" } },
    sep("s1"),
    {
      type: "item",
      key: "star",
      label: mail.is_starred ? "Unstar" : "Star",
      icon: Star,
      active: !!mail.is_starred,
      activeColor: "text-yellow-500",
      request: { action: mail.is_starred ? "unstar" : "star" },
    },
    {
      type: "item",
      key: "pin",
      label: mail.is_pinned ? "Unpin" : "Pin",
      icon: Pin,
      active: !!mail.is_pinned,
      activeColor: "text-blue-500",
      request: { action: mail.is_pinned ? "unpin" : "pin" },
    },
    {
      type: "item",
      key: "importance",
      label: mail.is_important ? "Not important" : "Mark as important",
      icon: AlertTriangle,
      active: !!mail.is_important,
      activeColor: "text-orange-500",
      request: { action: mail.is_important ? "unimportance" : "importance" },
    },
    {
      type: "item",
      key: "read",
      label: mail.is_read ? "Mark as unread" : "Mark as read",
      icon: mail.is_read ? MailOpen : Mail,
      shortcut: "⇧U",
      request: { action: mail.is_read ? "mark_as_unread" : "mark_as_read" },
    },
    sep("s2"),
    current === "archive"
      ? { type: "item", key: "unarchive", label: "Move to inbox", icon: ArchiveRestore, request: { action: "unarchive" } }
      : { type: "item", key: "archive", label: "Archive", icon: Archive, shortcut: "E", request: { action: "archive" } },
    {
      type: "sub",
      key: "move",
      label: "Move to",
      icon: FolderInput,
      items: targets.map((t) => ({ key: t.path, label: t.title, request: { action: "move", folder_path: t.path } })),
    },
    ...(labels.length > 0
      ? [
          {
            type: "sub",
            key: "labels",
            label: "Label as",
            icon: Tag,
            items: labels.map((l) => ({
              key: l.path,
              label: l.title,
              checked: tags.has(l.path),
              request: { action: tags.has(l.path) ? "remove_label" : "add_label", label: l.path },
            })),
          } as MailMenuEntry,
        ]
      : []),
    ...(categories && isCategorizedFolder(current)
      ? [
          {
            type: "sub",
            key: "category",
            label: "Category",
            icon: Inbox,
            items: MAIL_CATEGORIES.map((c) => ({
              key: c,
              label: CATEGORY_LABELS[c],
              checked: categoryOf(mail.tags) === c,
              request: { action: "set_category", category: c },
            })),
          } as MailMenuEntry,
          {
            type: "sub",
            key: "category_rule",
            label: "Always for this sender",
            icon: UserCheck,
            items: MAIL_CATEGORIES.map((c) => ({
              key: c,
              label: CATEGORY_LABELS[c],
              request: { action: "set_category_rule", category: c },
            })),
          } as MailMenuEntry,
        ]
      : []),
    ...(canUnsubscribe(mail.tags)
      ? [{ type: "item", key: "unsubscribe", label: "Unsubscribe", icon: MailMinus, request: { action: "unsubscribe" } } as MailMenuEntry]
      : []),
    current === "spam"
      ? { type: "item", key: "unspam", label: "Not spam", icon: MailCheck, request: { action: "unspam" } }
      : { type: "item", key: "report_spam", label: "Report spam", icon: MailWarning, request: { action: "report_spam" } },
    ...(current === "deleted"
      ? [{ type: "item", key: "restore", label: "Restore", icon: Undo2, request: { action: "restore" } } as MailMenuEntry]
      : []),
    sep("s3"),
    current === "snoozed"
      ? { type: "item", key: "unsnooze", label: "Unsnooze", icon: AlarmClockOff, request: { action: "unsnooze" } }
      : { type: "sub", key: "snooze", label: "Snooze", icon: Clock, items: snoozeOptions() },
    {
      type: "item",
      key: "mute",
      label: mail.is_muted ? "Unmute" : "Mute",
      icon: mail.is_muted ? Bell : BellOff,
      request: { action: mail.is_muted ? "unmute" : "mute" },
    },
    { type: "item", key: "add_to_tasks", label: "Add to Tasks", icon: CheckSquare, request: { action: "add_to_tasks" } },
    { type: "item", key: "block", label: "Block sender", icon: UserX, request: { action: "block" } },
    { type: "item", key: "create_rule", label: "Create rule from this message", icon: ListFilter, request: { action: "create_rule" } },
    { type: "item", key: "open_new_window", label: "Open in new window", icon: ExternalLink, request: { action: "open_new_window" } },
    { type: "item", key: "print", label: "Print", icon: Printer, request: { action: "print" } },
    { type: "item", key: "view_source", label: "View source", icon: FileCode, request: { action: "view_source" } },
    { type: "item", key: "download_eml", label: "Download .eml", icon: Download, request: { action: "download_eml" } },
    sep("s4"),
    {
      type: "item",
      key: "delete",
      label: current === "deleted" ? "Delete forever" : "Delete",
      icon: Trash2,
      shortcut: "⌫",
      danger: true,
      request: { action: "delete" },
    },
  ];
}

/** Folders mail can be moved to: the mailboxes and the user's folders, as loaded for the sidebar. */
export function useMoveTargets(): MoveTarget[] {
  const mailboxes = useMailStore((s) => s.all_mailbox);
  const folders = useMailStore((s) => s.all_folders);
  return useMemo(
    () => [...(mailboxes ?? []), ...(folders ?? [])].map((f) => ({ path: f.path, title: mailboxTitle(f) })),
    [mailboxes, folders],
  );
}

/** The user's labels, as loaded for the sidebar (get-folder-labels?type=LABEL). */
export function useMailLabels(): MailLabel[] {
  const labels = useMailStore((s) => s.all_labels);
  return useMemo(() => (labels ?? []).map((l) => ({ path: l.path, title: l.title || l.path })), [labels]);
}
