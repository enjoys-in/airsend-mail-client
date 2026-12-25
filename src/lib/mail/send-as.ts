// Which shared mailbox a send goes to, from its From address. No React here: lib/api/handler uses it.
// The shared mailboxes come from IndexedDB, mirrored into the store by MailboxListsSync's live query.

import { useMailStore, type SharedMailboxItem } from "@/store/mails";

/** The address in "Name <a@b.com>" or "a@b.com", lower-cased; "" when there is none. */
export function addressOf(value: string | null | undefined): string {
  const v = String(value ?? "");
  return (v.match(/<([^<>\s]+@[^<>\s]+)>/)?.[1] ?? v.match(/[^\s<>"]+@[^\s<>"]+/)?.[0] ?? "").toLowerCase();
}

/** Only send_as lets a member send from a shared mailbox (read < manage < send_as). */
export const canSendAs = (box: SharedMailboxItem) => box.role === "send_as";

/** The shared mailbox to send in (its X-Mailbox-Email) when `from` is one the user may send as. */
export function sendAsMailbox(from: string | null | undefined): string | null {
  const address = addressOf(from);
  if (!address) return null;
  const box = useMailStore.getState().sharedMailboxes.find((m) => canSendAs(m) && m.owner_email.toLowerCase() === address);
  return box ? box.owner_email : null;
}
