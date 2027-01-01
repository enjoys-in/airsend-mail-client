// ============================================================================
// One dispatcher for every mail action: the list's right-click menu, hover
// buttons, the selection toolbar and the opened message's menu.
//
// Client actions (reply, open in a new window, print, …) run here in the
// browser. Server actions go to PATCH /update-mail-event, and only the ones
// the API accepts are sent: anything else used to come back as an error.
// ============================================================================

import { toast } from "sonner";

import { airsendDB } from "@/db";
import { applyMailActionResult, type MailEventResult } from "@/db/mailbox-sync";
import { API } from "@/lib/api/handler";
import { instance } from "@/lib/api/api.instance";
import { blockedSendersApi, rememberBlockedSenders } from "@/lib/api/blocked-senders";
import { rememberAllowedSenders } from "@/lib/api/allowed-senders";
import type { ApiResponse } from "@/lib/types";
import type { GetAllMailsPayload } from "@/lib/types/mail.interface";
import type { MailEventData } from "@/lib/types/update-mail-events.interface";
import { useMailStore } from "@/store/mails";
import { getDecryptedFields, openComposeFor } from "@/app/v2/(version-2)/u/mail/[folder]/[message_id]/_components/use-mail-actions";
import { loadRawMail } from "./load-raw-mail";
import { useMailDialogStore } from "./mail-dialogs";
import { canonicalMailboxPath } from "./mailbox-aliases";
import { CATEGORY_LABELS, readCategory, withCategory, type MailCategory } from "./mail-categories";
import { markCurrentListStale, markListStale } from "@/db/mailbox-sync";
import { CustomEventKey } from "@/hooks/use-custom-event";
import { useMultiTabStore } from "@/store/settings/multiTabSystem";

export interface MailActionRequest {
  action: string;
  message_id: string[];
  /** Target folder of a move (canonical path, e.g. "spam", "deleted") */
  folder_path?: string;
  /** Label path for add_label / remove_label */
  label?: string;
  /** RFC3339 time a snooze ends */
  until?: string;
  /** set_category: primary, promotions, social or updates (POST /mail-category) */
  category?: string;
  /** unspam: also always allow each mail's sender address, or its whole domain */
  allow?: "sender" | "domain";
  /** Set once the user confirmed an action that asks first (block, unspam) */
  confirmed?: boolean;
  /**
   * false: only these messages, in `currentFolder` (one message of the conversation view, in its own folder). Omitted:
   * the server takes each named mail's whole conversation, as a list row shows it.
   */
  whole_thread?: boolean;
}

/** Actions that run in the browser, never sent to the API. */
const CLIENT_ACTIONS = new Set([
  "reply",
  "reply_all",
  "forward",
  "open_new_window",
  "add_to_tasks",
  "print",
  "view_source",
  "download_eml",
  "create_rule",
]);

/** The actions PATCH /update-mail-event accepts (apiv2 MailDataService.applyAction). */
const SERVER_ACTIONS = new Set([
  "delete",
  "delete_all",
  "mark_as_read",
  "mark_as_unread",
  "mark_all_as_read",
  "mark_all_as_unread",
  "read",
  "unread",
  "pin",
  "unpin",
  "star",
  "unstar",
  "importance",
  "unimportance",
  "archive",
  "unarchive",
  "spam",
  "block",
  "unblock",
  "unspam",
  "add_label",
  "remove_label",
  "snooze",
  "unsnooze",
  "mute",
  "unmute",
  "move",
  "move_all",
  "move-to-folder",
]);

/** Actions with their own endpoint, which answers like update-mail-event. Both take mail out of the folder. */
const POST_ACTIONS: Record<string, string> = {
  report_spam: "/api/v1/report-spam",
  restore: "/api/v1/restore-mail",
};

/**
 * Client names of server actions. "Flag for follow-up" is the importance flag. The toolbar's "Mark All as Read /
 * Unread" (the selected rows) reads or unreads their conversations, as a row's own read does: the server's
 * mark_all_as_* change the named mails only, which left each row's unread_count for the list to guess.
 */
const ALIASES: Record<string, string> = {
  flag: "importance",
  unflag: "unimportance",
  mark_all_as_read: "mark_as_read",
  mark_all_as_unread: "mark_as_unread",
};

/** Actions that take mail out of the folder on screen (the server applies them to whole threads). */
const REMOVING_ACTIONS = new Set([
  "delete",
  "delete_all",
  "move",
  "move_all",
  "move-to-folder",
  "archive",
  "unarchive",
  "spam",
  "unspam",
  "report_spam",
  "restore",
  "snooze",
  "unsnooze",
]);

/** What a flag-style action changes on the row, applied locally once the server confirms. */
const FLAG_UPDATES: Record<string, Partial<GetAllMailsPayload>> = {
  star: { is_starred: true },
  unstar: { is_starred: false },
  pin: { is_pinned: true },
  unpin: { is_pinned: false },
  importance: { is_important: true },
  unimportance: { is_important: false },
  mark_as_read: { is_read: true },
  read: { is_read: true },
  mark_as_unread: { is_read: false },
  unread: { is_read: false },
  mute: { is_muted: true },
  unmute: { is_muted: false },
};

/**
 * A list row is a conversation, unread while its unread_count is above 0 (isThreadUnread), and the server reads or
 * unreads all of it: the row's count follows, or it stays bold after "Mark as read".
 */
function readCountsOf(action: string, row: GetAllMailsPayload): Partial<GetAllMailsPayload> {
  if (action === "mark_as_read" || action === "read") return { unread_count: 0 } as Partial<GetAllMailsPayload>;
  if (action === "mark_as_unread" || action === "unread") {
    return { unread_count: Math.max(1, Number((row as { thread_count?: number }).thread_count) || 1) } as Partial<GetAllMailsPayload>;
  }
  return {};
}

/** The mail row for an id: the one the caller gave, from the list on screen, the opened mail, or IndexedDB. */
async function findMail(id: string, known?: GetAllMailsPayload[]): Promise<GetAllMailsPayload | null> {
  const given = known?.find((m) => m.message_id === id);
  if (given) return given;
  const { all_emails, selectedMail } = useMailStore.getState();
  const found = all_emails?.find((m) => m.message_id === id) ?? (selectedMail?.message_id === id ? selectedMail : null);
  if (found) return found;
  const mailbox = useMailStore.getState().activeSharedMailbox;
  return ((await airsendDB.getMailIn(mailbox, id).catch(() => null)) as GetAllMailsPayload | null) ?? null;
}

function saveFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function fileNameOf(subject: string | undefined): string {
  return (subject || "").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80) || "message";
}

/** Prints the mail from a sandboxed frame: the sanitized body under a From / To / Date / Subject header. */
async function printMail(raw: string) {
  const [{ default: PostalMime }, { default: DOMPurify }] = await Promise.all([import("postal-mime"), import("dompurify")]);
  const email = await PostalMime.parse(raw);
  const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const who = (a?: { name?: string; address?: string }) => (a ? esc(a.name ? `${a.name} <${a.address ?? ""}>` : a.address ?? "") : "");
  // Nothing remote is loaded (no images, styles or backgrounds by URL), so printing does not trip trackers.
  const body = email.html
    ? DOMPurify.sanitize(email.html, {
        FORBID_TAGS: ["style", "link", "form", "input", "button"],
        FORBID_ATTR: ["style", "background", "srcset"],
        ALLOWED_URI_REGEXP: /^(?:data:image\/|mailto:|#)/i,
      })
    : `<pre style="white-space:pre-wrap;font:inherit">${esc(email.text ?? "")}</pre>`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(email.subject ?? "")}</title>
<style>body{font-family:system-ui,sans-serif;font-size:13px;margin:24px}header{border-bottom:1px solid #ccc;margin-bottom:16px;padding-bottom:8px}h1{font-size:18px;margin:0 0 8px}header div{color:#444}img{max-width:100%}</style>
</head><body><header><h1>${esc(email.subject ?? "(no subject)")}</h1>
<div>From: ${who(email.from)}</div><div>To: ${(email.to ?? []).map(who).join(", ")}</div>
<div>Date: ${esc(email.date ? new Date(email.date).toLocaleString() : "")}</div></header>${body}</body></html>`;

  const frame = document.createElement("iframe");
  // Same-origin without scripts: the page can call print() on it, the mail cannot run anything.
  frame.setAttribute("sandbox", "allow-same-origin allow-modals");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  frame.srcdoc = html;
  frame.onload = () => {
    const win = frame.contentWindow;
    if (!win) return frame.remove();
    win.onafterprint = () => frame.remove();
    win.print();
  };
  document.body.appendChild(frame);
}

/** How the caller moves to another page (the app router's push); a full page load without one. */
export interface MailActionOptions {
  navigate?: (href: string) => void;
  /**
   * The rows the action is for, when they may be in neither the list nor the opened mail (a message of the
   * conversation view): client actions and dialogs read them from here first.
   */
  mails?: GetAllMailsPayload[];
  /** A dialog finished an action that took the mail out of its folder: the caller's own follow-up, in place of going back to the list. */
  onMoved?: () => void;
}

async function runClientAction(
  action: string,
  ids: string[],
  currentFolder: string,
  options: MailActionOptions,
): Promise<MailActionOutcome> {
  const id = ids[0];
  if (!id) return "failed";
  if (action === "open_new_window") {
    window.open(`/v2/u/mail/${encodeURIComponent(currentFolder)}/${encodeURIComponent(id)}`, "_blank", "noopener");
    return "done";
  }

  const mail = await findMail(id, options.mails);
  if (!mail) {
    toast.error("This mail is no longer available");
    return "failed";
  }
  switch (action) {
    case "reply":
      openComposeFor(mail, "reply");
      return "done";
    case "reply_all":
      openComposeFor(mail, "reply-all");
      return "done";
    case "forward":
      openComposeFor(mail, "forward");
      return "done";
    case "add_to_tasks":
      useMailDialogStore.getState().open({ kind: "add_to_tasks", mail, folder: currentFolder });
      return "dialog";
    case "create_rule": {
      // Settings → Rules opens its builder pre-filled from these, then drops them from the URL
      const fields = getDecryptedFields(mail);
      const query = new URLSearchParams({ rule_message_id: mail.message_id });
      const from = senderAddress(fields.fromEmail);
      if (from) query.set("rule_from", from);
      if (fields.subject) query.set("rule_subject", fields.subject);
      const href = `/v2/u/settings?${query.toString()}#filters`;
      (options.navigate ?? ((h: string) => window.location.assign(h)))(href);
      return "done";
    }
  }

  // The rest needs the raw message, decrypted in the browser.
  const raw = await loadRawMail(id);
  if (action === "download_eml") {
    saveFile(`${fileNameOf(getDecryptedFields(mail).subject)}.eml`, raw, "message/rfc822");
  } else if (action === "view_source") {
    // text/plain, so nothing in the message is rendered or run
    const url = URL.createObjectURL(new Blob([raw], { type: "text/plain;charset=utf-8" }));
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } else if (action === "print") {
    await printMail(raw);
  }
  return "done";
}

/**
 * Applies a server action's response to IndexedDB and the list on screen: the touched messages (whole threads
 * when mail left the folder), the folder counts and the flags. Returns the ids that were touched.
 */
async function applyServerResult(
  action: string,
  ids: string[],
  currentFolder: string,
  result: MailEventResult | null,
  label?: string,
  wholeThread = true,
) {
  const removesMail = REMOVING_ACTIONS.has(action);
  const affected = await applyMailActionResult({ result, fallbackIds: ids, currentFolder, removesMail });
  const store = useMailStore.getState();
  if (removesMail) {
    const gone = new Set(affected);
    store.setAllEmails(store.all_emails?.filter((m) => !gone.has(m.message_id)) || []);
    store.setCheckedItems([]);
  }
  // The conversation's lists in the other folders it reached (a reply of yours in Sent) load again on their next open
  const elsewhere = Object.keys(result?.counts ?? {}).filter((f) => f.toLowerCase() !== currentFolder.toLowerCase());
  if (!removesMail && elsewhere.length > 0) await markListStaleFor(elsewhere);
  if (!wholeThread) {
    // One message of a conversation: the conversation's row (its newest mail, its counts) is the server's to work
    // out, so its lists load again: now for the folder on screen, on their next open for the others
    await markListStaleFor([currentFolder, ...elsewhere]);
    window.dispatchEvent(new CustomEvent(CustomEventKey.SyncMail));
    return affected;
  }
  const isLabel = (action === "add_label" || action === "remove_label") && !!label;
  const changesOf = (m: GetAllMailsPayload): Partial<GetAllMailsPayload> | undefined => {
    if (!isLabel || !label) return { ...FLAG_UPDATES[action], ...readCountsOf(action, m) };
    const tags = (m.tags ?? []).filter((t) => t !== label);
    return { tags: action === "add_label" ? [...tags, label] : tags };
  };
  if ((FLAG_UPDATES[action] || isLabel) && ids.length) {
    const touched = new Set(ids);
    const update = (m: GetAllMailsPayload) => (touched.has(m.message_id) ? { ...m, ...changesOf(m) } : m);
    if (store.all_emails) store.setAllEmails(store.all_emails.map(update));
    if (store.selectedMail && touched.has(store.selectedMail.message_id)) store.setSelectedMail(update(store.selectedMail));
    await Promise.all(
      ids.map(async (id) => {
        const row = (await findMail(id)) ?? ({ message_id: id, tags: [] } as unknown as GetAllMailsPayload);
        // The copy in the mailbox on screen (a shared mailbox's rows are not the account's own)
        await airsendDB.updateMailIn(store.activeSharedMailbox, id, changesOf(row) as any).catch(() => {});
      }),
    );
  }
  if (action === "move_all" || action === "delete_all") store.setCheckedItems([]);
  return affected;
}

/** Marks folder lists of the mailbox on screen stale (a shared mailbox's own lists when one is open). */
async function markListStaleFor(folders: string[]) {
  const shared = useMailStore.getState().activeSharedMailbox;
  await (shared ? markListStale(shared, folders) : markCurrentListStale(folders));
}

/**
 * Puts the mails' conversations in a category (POST /mail-category) and gives the rows the new category tag, in the
 * list and in this browser's copy (labels kept).
 */
async function setMailCategory(ids: string[], category: MailCategory, currentFolder: string): Promise<MailActionOutcome> {
  const { data } = await API.setMailCategory(ids, category, currentFolder);
  if (!data?.success) {
    toast.error(data?.message || "That did not work");
    return "failed";
  }
  const touched = new Set([...(data.result?.message_ids ?? []), ...ids]);
  const store = useMailStore.getState();
  const retag = (m: GetAllMailsPayload) => (touched.has(m.message_id) ? { ...m, tags: withCategory(m.tags, category) } : m);
  if (store.all_emails) store.setAllEmails(store.all_emails.map(retag));
  if (store.selectedMail && touched.has(store.selectedMail.message_id)) store.setSelectedMail(retag(store.selectedMail));
  await Promise.all(
    [...touched].map(async (id) => {
      const row = await findMail(id);
      if (!row) return;
      await airsendDB.updateMailIn(store.activeSharedMailbox, id, { tags: withCategory(row.tags, category) } as any).catch(() => {});
    }),
  );
  toast.success(`Moved to ${CATEGORY_LABELS[category]}`);
  return "done";
}

/**
 * "Always put mail from this sender in…": saves the rule (future mail) and the API moves the inbox mail already there
 * from that sender; the list loads again so the rows show their new category.
 */
async function setSenderCategoryRule(id: string, category: MailCategory, known?: GetAllMailsPayload[]): Promise<MailActionOutcome> {
  const mail = await findMail(id, known);
  const sender = mail ? senderAddress(getDecryptedFields(mail).fromEmail) : "";
  if (!sender) {
    toast.error("No sender address on this mail");
    return "failed";
  }
  const { data } = await API.setCategoryRule(sender, category);
  if (!data?.success) {
    toast.error(data?.message || "That did not work");
    return "failed";
  }
  const moved = Number(data.result?.moved) || 0;
  // The rows of that sender changed on the server: the inbox list loads again
  await markCurrentListStale(["inbox"]);
  window.dispatchEvent(new CustomEvent(CustomEventKey.SyncMail));
  toast.success(`Mail from ${sender} will go to ${CATEGORY_LABELS[category]}${moved > 0 ? ` (${moved} moved now)` : ""}`);
  return "done";
}

/**
 * Unsubscribes from a mail's sender, asking first (a toast with the button). The API only reads the mail's
 * List-Unsubscribe header; this browser acts: the one-click request (RFC 8058, a no-cors form POST: no reply to read,
 * nothing from the sender's site loaded), else the sender's page in a new tab, else a prefilled mail to send.
 */
async function unsubscribeFrom(id: string, confirmed: boolean): Promise<MailActionOutcome> {
  const { data } = await API.getUnsubscribeOptions(id);
  if (!data?.success || !data.result) {
    toast.error(data?.message || "Could not read this mail's unsubscribe link");
    return "failed";
  }
  const { one_click_url, url, mailto, sender } = data.result;
  const who = sender || "this sender";
  if (!one_click_url && !url && !mailto) {
    toast.info(`${who} gives no way to unsubscribe`);
    return "failed";
  }
  if (!confirmed) {
    toast(`Unsubscribe from ${who}?`, {
      description: one_click_url ? "They will stop sending you these mails." : url ? "Their unsubscribe page opens in a new tab." : "A mail asking to unsubscribe is written for you to send.",
      action: { label: "Unsubscribe", onClick: () => void unsubscribeFrom(id, true) },
    });
    return "dialog";
  }
  if (one_click_url) {
    try {
      await fetch(one_click_url, {
        method: "POST",
        mode: "no-cors",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "List-Unsubscribe=One-Click",
      });
      toast.success(`Unsubscribed from ${who}`);
      return "done";
    } catch {
      if (!url && !mailto) {
        toast.error(`Could not reach ${who} to unsubscribe. Try again later.`);
        return "failed";
      }
    }
  }
  if (url) {
    window.open(url, "_blank", "noopener,noreferrer");
    return "done";
  }
  if (mailto) {
    useMultiTabStore.getState().createTabWithData(mailto.subject || "Unsubscribe", {
      to: [mailto.to],
      subject: mailto.subject || "unsubscribe",
      body: mailto.body || "unsubscribe",
    });
    return "done";
  }
  return "failed";
}

/** The sender address in a From value ("Name <a@b.com>" or "a@b.com"). */
export function senderAddress(from: string): string {
  return (from.match(/<([^<>\s]+@[^<>\s]+)>/)?.[1] ?? from.match(/[^\s<>"]+@[^\s<>"]+/)?.[0] ?? "").toLowerCase();
}

/**
 * Blocks the sender domains of these mails ("@example.com" entries in the blocked-senders list). Kept on
 * POST /blocked-senders: servers before PATCH block {scope:"domain"} would block only the address.
 */
async function blockDomains(ids: string[], known?: GetAllMailsPayload[]): Promise<MailActionOutcome> {
  const mails = await Promise.all(ids.map((id) => findMail(id, known)));
  const entries = [
    ...new Set(
      mails
        .map((m) => (m ? senderAddress(getDecryptedFields(m).fromEmail).split("@")[1] : ""))
        .filter((d): d is string => !!d)
        .map((d) => `@${d}`),
    ),
  ];
  if (entries.length === 0) {
    toast.error("No sender domain to block");
    return "failed";
  }
  await blockedSendersApi.add(entries);
  toast.success(`Blocked ${entries.join(", ")}`);
  return "done";
}

/** "dialog": a dialog was opened to finish the action (it runs the action itself). */
export type MailActionOutcome = "done" | "dialog" | "failed";

/** Runs a mail action. Errors are shown as toasts. */
export async function runMailAction(
  request: MailActionRequest,
  currentFolder: string,
  options: MailActionOptions = {},
): Promise<MailActionOutcome> {
  const ids = request.message_id ?? [];
  const single = request.whole_thread === false;
  // A dialog finishes the action itself: with the same scope, rows and follow-up
  const dialogScope = {
    ...(single && { wholeThread: false as const }),
    ...(options.mails && { mails: options.mails }),
    ...(options.onMoved && { onMoved: options.onMoved }),
  };
  try {
    if (CLIENT_ACTIONS.has(request.action)) {
      return await runClientAction(request.action, ids, currentFolder, options);
    }

    const action = ALIASES[request.action] ?? request.action;
    if ((action === "block" || action === "block_domain") && !request.confirmed) {
      if (ids.length === 0) return "failed";
      useMailDialogStore.getState().open({ kind: "block", ids, currentFolder, ...dialogScope });
      return "dialog";
    }
    if (action === "block_domain") return await blockDomains(ids, options.mails);
    if (action === "set_category") {
      if (ids.length === 0) return "failed";
      return await setMailCategory(ids, readCategory(request.category), currentFolder);
    }
    if (action === "set_category_rule") {
      if (ids.length === 0) return "failed";
      return await setSenderCategoryRule(ids[0], readCategory(request.category), options.mails);
    }
    if (action === "unsubscribe") {
      if (ids.length === 0) return "failed";
      return await unsubscribeFrom(ids[0], request.confirmed === true);
    }
    if (action === "unspam" && !request.confirmed) {
      if (ids.length === 0) return "failed";
      useMailDialogStore.getState().open({ kind: "unspam", ids, currentFolder, ...dialogScope });
      return "dialog";
    }
    if (!SERVER_ACTIONS.has(action) && !(action in POST_ACTIONS)) {
      toast.error("This action is not available yet");
      return "failed";
    }
    if (ids.length === 0) return "failed";
    if ((action === "move" || action === "move_all") && !request.folder_path) {
      useMailDialogStore.getState().open({ kind: "move", action, ids, currentFolder, ...dialogScope });
      return "dialog";
    }
    if (action === "snooze" && !request.until) {
      useMailDialogStore.getState().open({ kind: "snooze", ids, currentFolder, ...dialogScope });
      return "dialog";
    }

    let body: ApiResponse<MailEventResult | null>;
    if (action in POST_ACTIONS) {
      const { data: res } = await instance.post<ApiResponse<MailEventResult | null>>(
        `${POST_ACTIONS[action]}?current_mailbox=${encodeURIComponent(currentFolder)}`,
        { message_id: ids, ...(single && { whole_thread: false }) },
      );
      body = res;
    } else {
      const data: MailEventData = {
        action: action as MailEventData["action"],
        message_id: ids,
        // A move to "trash" / "junk" is one to the Trash / Spam mailbox
        ...(request.folder_path && { folder_path: canonicalMailboxPath(request.folder_path) }),
        ...(request.label && { label: request.label }),
        ...(request.until && { until: request.until }),
        ...(action === "unspam" && request.allow && { allow: request.allow }),
        ...(single && { whole_thread: false }),
      };
      const { data: res } = await API.handleMailEvents(data, currentFolder);
      body = res as ApiResponse<MailEventResult | null>;
    }
    if (!body?.success) {
      toast.error(body?.message || "That did not work");
      return "failed";
    }
    await applyServerResult(action, ids, currentFolder, body.result, request.label, !single);
    const allowed = (body.result as { allowed?: unknown } | null)?.allowed;
    if (Array.isArray(allowed)) rememberAllowedSenders(allowed as string[]);
    const blocked = (body.result as { blocked?: unknown } | null)?.blocked;
    if (Array.isArray(blocked)) rememberBlockedSenders(blocked as string[]);
    toast.success(body.message);
    return "done";
  } catch (err) {
    toast.error(err instanceof Error && err.message ? err.message : "That did not work");
    return "failed";
  }
}

/** Actions that take the mail out of the folder on screen (the opened mail should close). */
export function removesMail(action: string): boolean {
  return REMOVING_ACTIONS.has(ALIASES[action] ?? action);
}
