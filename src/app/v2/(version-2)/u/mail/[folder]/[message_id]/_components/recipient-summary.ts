/** "Name <address>" or a bare address: the name to show (the address when there is no name), and the address. */
export function parseRecipient(raw: unknown): { name: string; address: string } {
  const value = String(raw ?? "").trim();
  const match = value.match(/^"?(.*?)"?\s*<([^>]+)>$/);
  if (match) return { name: match[1].trim() || match[2].trim(), address: match[2].trim() };
  return { name: value, address: value };
}
