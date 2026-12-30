/**
 * A plain-text mail (no HTML part, as many newsletters and most mail from scripts and terminals) as HTML for the mail
 * frame: everything escaped, line breaks and spacing kept (pre-wrap), links and addresses clickable, quoted lines
 * ("> …") set off as a quote. The frame's own sanitizing, link guard and color fixes apply as for any mail.
 *
 * Pure, so it runs under the unit tests (plain-text.test.ts).
 */

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string)

/** Links (http, https, www.) and addresses in already escaped text, as <a>. Trailing punctuation stays outside. */
function linkify(escaped: string): string {
  return escaped.replace(
    /\b((?:https?:\/\/|www\.)[^\s<>"']+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g,
    (match) => {
      const trail = match.match(/[.,;:!?)\]]+$/)?.[0] ?? ""
      const target = trail ? match.slice(0, -trail.length) : match
      const href = target.includes("@") && !/^(?:https?:\/\/|www\.)/i.test(target)
        ? `mailto:${target}`
        : /^www\./i.test(target) ? `https://${target}` : target
      return `<a href="${href}" target="_blank" rel="noopener noreferrer">${target}</a>${trail}`
    },
  )
}

export function plainTextToHtml(text: string | null | undefined): string {
  const source = String(text ?? "").replace(/\r\n?/g, "\n").replace(/\s+$/, "")
  if (!source.trim()) return ""
  const lines = source.split("\n")
  const out: string[] = []
  let quote: string[] = []
  const flushQuote = () => {
    if (quote.length === 0) return
    out.push(
      `<blockquote style="margin:0.5em 0;padding-left:0.75em;border-left:3px solid rgba(127,127,127,0.45);opacity:0.8">${quote.join("\n")}</blockquote>`,
    )
    quote = []
  }
  for (const line of lines) {
    const quoted = line.match(/^\s*(?:&gt;|>)\s?(.*)$/)
    if (quoted) {
      quote.push(linkify(escapeHtml(quoted[1])))
      continue
    }
    flushQuote()
    out.push(linkify(escapeHtml(line)))
  }
  flushQuote()
  // Quotes are blocks: no extra line break around them
  const body = out.join("\n").replace(/\n?(<blockquote[^>]*>)/g, "$1").replace(/(<\/blockquote>)\n?/g, "$1")
  return `<div style="white-space:pre-wrap;word-break:break-word;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;font-size:14px;line-height:1.55">${body}</div>`
}
