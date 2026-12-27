// The list behind the composer's "From" (hook: from-options.ts). Pure, so it can be tested without the stores.

export interface FromOption {
  email: string;
  name: string;
  kind: "account" | "alias" | "shared";
}

interface Address {
  email: string;
  name?: string | null;
}

/**
 * The current account first, then the other accounts, the current account's aliases and the shared mailboxes, each
 * address once. The current account is always there, also while the list of accounts is empty: whoever picks an alias
 * must be able to go back. Wildcard subdomains ("*@*.domain") are patterns, not addresses, so they are left out.
 */
export function buildFromOptions(input: {
  current?: Address | null;
  accounts?: Address[] | null;
  aliases?: unknown;
  shared?: Address[];
}): FromOption[] {
  const seen = new Set<string>();
  const out: FromOption[] = [];
  const add = (email: string | null | undefined, name: string | null | undefined, kind: FromOption["kind"]) => {
    const address = (email ?? "").trim();
    const key = address.toLowerCase();
    if (!key || key.includes("*") || seen.has(key)) return;
    seen.add(key);
    out.push({ email: address, name: name || "", kind });
  };
  if (input.current) add(input.current.email, input.current.name, "account");
  for (const account of input.accounts ?? []) add(account.email, account.name, "account");
  for (const alias of Array.isArray(input.aliases) ? input.aliases : []) add(String(alias), input.current?.name, "alias");
  for (const box of input.shared ?? []) add(box.email, box.name, "shared");
  return out;
}
