/**
 * How a mail row in the list reads: the sender's name (its address on hover), a preview without links and markup
 * leftovers, a short date, and the labels it carries. Pure functions, so the rules run under the unit tests
 * (row-display.test.ts).
 */

/** "Name <a@b.com>" → { name: "Name", address: "a@b.com" }; a bare address has no name. Quotes are dropped. */
export function senderParts(from: string | null | undefined): { name: string; address: string } {
  const value = String(from ?? "").trim()
  const angled = value.match(/^(.*?)\s*<([^<>]+)>\s*$/)
  if (angled) {
    const name = angled[1].trim().replace(/^["']+|["']+$/g, "").trim()
    return { name, address: angled[2].trim() }
  }
  return { name: "", address: value.replace(/^["']+|["']+$/g, "") }
}

/** What the row shows for a sender: the name, else the address (the full "Name <address>" goes in the tooltip). */
export function senderLabel(from: string | null | undefined): string {
  const { name, address } = senderParts(from)
  return name || address || "(unknown sender)"
}

/**
 * The preview text of a row, readable: the first characters of the body without what reads as noise in a list:
 * bracketed links ("Company Logo [https://…/logo.png]"), bare links, markup tags and their broken leftovers
 * ("</plaint", where the stored preview cut a tag in half), entities, and runs of dashes or underscores.
 */
export function cleanPreview(text: string | null | undefined): string {
  return String(text ?? "")
    // Links in brackets or angle brackets, with their brackets
    .replace(/[[(<]\s*(?:https?:\/\/|mailto:|www\.)[^\])>\s]*\s*[\])>]?/gi, " ")
    // Bare links
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, " ")
    // Tags, and a tag cut short at the end ("</plaint")
    .replace(/<\/?[a-z][^<>]*>/gi, " ")
    .replace(/<\/?[a-z][a-z0-9-]*\s*$/gi, " ")
    // Entities
    .replace(/&nbsp;/gi, " ")
    .replace(/&(?:amp|lt|gt|quot|#39);/gi, (e) => ({ "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" })[e.toLowerCase()] ?? " ")
    // Rules drawn with dashes, underscores, equals or stars
    .replace(/[-_=*]{4,}/g, " ")
    // Empty brackets left behind
    .replace(/\[\s*\]|\(\s*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

/**
 * The row's date, short as in Gmail: today the time ("07:44 AM"), yesterday "Yesterday", earlier this year
 * "16 Dec", other years "16 Dec 2025". Local time. An invalid date gives "".
 */
export function rowDate(date: Date | string | number | null | undefined, now: Date = new Date()): string {
  if (date === null || date === undefined || date === "") return ""
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return ""
  if (sameDay(d, now)) {
    const h = d.getHours() % 12 || 12
    return `${String(h).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() < 12 ? "AM" : "PM"}`
  }
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (sameDay(d, yesterday)) return "Yesterday"
  const dayMonth = `${d.getDate()} ${MONTHS[d.getMonth()]}`
  return d.getFullYear() === now.getFullYear() ? dayMonth : `${dayMonth} ${d.getFullYear()}`
}

/** The full date and time, for the date's tooltip. */
export function fullDate(date: Date | string | number | null | undefined): string {
  if (date === null || date === undefined || date === "") return ""
  const d = date instanceof Date ? date : new Date(date)
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })
}

export type RowLabel = { path: string; title: string; color?: string | null }

/** The user's labels a mail carries (its tags that are label paths), in the labels' order. */
export function labelsOf(tags: readonly string[] | null | undefined, labels: readonly RowLabel[] | null | undefined): RowLabel[] {
  const carried = new Set(tags ?? [])
  return (labels ?? []).filter((l) => l?.path && carried.has(l.path))
}
