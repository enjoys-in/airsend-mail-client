/**
 * The "to" line of an open mail: the first few recipients (by name when they have one), then how many more. A mail
 * to dozens of people listed every address on one line, which pushed the reading pane wider than the screen. The full
 * list stays in the line's title and in the details under the chevron.
 */
export function recipientSummary(recipients: readonly string[], shown = 3): string {
  const names = recipients
    .map((raw) => {
      const value = String(raw ?? "").trim();
      const match = value.match(/^"?(.*?)"?\s*<([^>]+)>$/);
      return match ? match[1].trim() || match[2].trim() : value;
    })
    .filter(Boolean);
  if (names.length <= shown) return names.join(", ");
  return `${names.slice(0, shown).join(", ")} +${names.length - shown} more`;
}
