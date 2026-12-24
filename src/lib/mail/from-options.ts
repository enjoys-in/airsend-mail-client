// ============================================================================
// The addresses the composer's "From" offers: the signed-in accounts, and
// what the server lets this account send from (own address, accepted
// aliases, shared mailboxes with send_as; read and manage may not send). The
// server checks every From (SenderPolicy), and a shared mailbox always sends
// from its own address.
// ============================================================================

import { useMemo } from "react";

import type { GetAllMailsPayload } from "@/lib/types/mail.interface";
import { useAppSelector } from "@/store/hooks";
import { useMailStore } from "@/store/mails";
import { useSettingsStore } from "@/store/settings";
import { useCachedQuery } from "@/hooks/use-cached-query";
import { sendableAddressesApi, sendableAddressesKey } from "@/lib/api/sendable-addresses";
import { addressOf, canSendAs } from "./send-as";

export { sendAsMailbox } from "./send-as";

export interface FromOption {
  email: string;
  name: string;
  kind: "account" | "alias" | "shared";
}


/**
 * Every From the user may pick: `accounts` (default: the signed-in ones), then what the server says this
 * account may send from (GET /sendable-addresses: own, accepted aliases, send_as shared mailboxes). On a
 * server without that endpoint: the account's aliases and the send_as mailboxes from the sidebar's list.
 * Wildcard subdomains ("*@*.domain") are patterns, not addresses, so they are not offered.
 */
export function useFromOptions(accounts?: Array<{ email: string; name: string }>): FromOption[] {
  const signedIn = useAppSelector((s) => s.accounts.accounts);
  const currAccount = useAppSelector((s) => s.accounts.currAccount);
  const aliases = useSettingsStore((s) => s.settings?.aliases);
  const sharedMailboxes = useMailStore((s) => s.sharedMailboxes);
  const scope = currAccount?.email?.trim().toLowerCase();
  const { data: sendable } = useCachedQuery(scope ? sendableAddressesKey(scope) : null, sendableAddressesApi.fetcher, {
    revalidateOnFocus: false,
  });
  const list = accounts ?? signedIn;
  return useMemo(() => {
    const seen = new Set<string>();
    const out: FromOption[] = [];
    const add = (email: string, name: string, kind: FromOption["kind"]) => {
      const key = email.trim().toLowerCase();
      if (!key || key.includes("*") || seen.has(key)) return;
      seen.add(key);
      out.push({ email: email.trim(), name, kind });
    };
    for (const a of list ?? []) add(a.email, a.name || "", "account");
    if (Array.isArray(sendable)) {
      const kinds = { own: "account", alias: "alias", shared: "shared" } as const;
      for (const a of sendable) {
        if (a.kind === "wildcard") continue;
        add(a.email, a.name || (a.kind === "shared" ? "" : currAccount?.name || ""), kinds[a.kind]);
      }
      return out;
    }
    for (const alias of Array.isArray(aliases) ? aliases : []) add(String(alias), currAccount?.name || "", "alias");
    for (const box of sharedMailboxes) if (canSendAs(box)) add(box.owner_email, box.name || "", "shared");
    return out;
  }, [list, sendable, aliases, currAccount?.name, sharedMailboxes]);
}

/**
 * Where a reply or forward of `mail` should come from, best first. Mail we sent: the address it went out
 * from. Mail we received: an alias of ours it was sent to, else the mailbox it is in (not another of the
 * recipients, who may be another account signed in here).
 */
export function replyFromCandidates(mail: GetAllMailsPayload): string[] {
  const mailbox = addressOf(mail.receipient);
  if (mail.folder === "sent") return [...new Set([addressOf(mail.from_email), mailbox].filter(Boolean))];
  const aliases = new Set(
    (useSettingsStore.getState().settings?.aliases ?? []).map((a) => String(a).trim().toLowerCase()),
  );
  const recipients = (Array.isArray(mail.receipients) ? mail.receipients : []).map(addressOf);
  return [...new Set([...recipients.filter((r) => aliases.has(r)), mailbox].filter(Boolean))];
}

/** The first option that is one of `candidates`. */
export function pickFrom(options: FromOption[], candidates: string[] | undefined): FromOption | null {
  for (const c of candidates ?? []) {
    const hit = options.find((o) => o.email.toLowerCase() === c.toLowerCase());
    if (hit) return hit;
  }
  return null;
}

/** The From a reply to `mail` defaults to: the address it was received at (null: use the current account). */
export function useDefaultReplyFrom(mail: GetAllMailsPayload | null | undefined): FromOption | null {
  const options = useFromOptions();
  return useMemo(() => (mail ? pickFrom(options, replyFromCandidates(mail)) : null), [mail, options]);
}
