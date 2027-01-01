// ============================================================================
// HTML notices (format "html"): cleaned again before they are shown, with DOMPurify (as the mail previews are) and
// the same allow-list the API applies when the notice is saved (apiv2 SystemNotifications.html.ts). The notice is
// drawn inside the app's own page, not in a sandboxed frame like a mail, so the list is tighter than the mail one:
//
//  - Formatting, lists, headings, quotes, code, simple tables. No script, style, iframe, object, embed, form, input,
//    svg, math, meta, link or base; no class, id, data-* or on* attribute.
//  - a: href http(s) or mailto only; always a new tab, rel="noopener noreferrer".
//  - img: src https only (anything else drops the image).
//  - style: colour, background colour, text alignment, weight, italics, underline, with plain values. Nothing that
//    could move it out of its box (position, size, margins, transforms) or load anything (url()).
//
// Browser only: on the server (no window) the HTML is not shown at all.
// ============================================================================

import DOMPurify from "dompurify";

const ALLOWED_TAGS = [
  "p", "br", "hr", "div", "span",
  "b", "strong", "i", "em", "u", "s", "strike", "del", "ins", "mark", "small", "sub", "sup", "code", "pre", "blockquote",
  "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption",
  "a", "img",
];

const ALLOWED_ATTR = ["href", "title", "target", "rel", "src", "alt", "width", "height", "colspan", "rowspan", "style"];

const COLOR = [/^#[0-9a-f]{3,8}$/i, /^rgba?\(\s*\d{1,3}%?\s*,\s*\d{1,3}%?\s*,\s*\d{1,3}%?\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/i, /^[a-z]{3,20}$/i];

const STYLES: Record<string, RegExp[]> = {
  color: COLOR,
  "background-color": COLOR,
  "text-align": [/^(left|right|center|justify)$/i],
  "font-weight": [/^(normal|bold|[1-9]00)$/i],
  "font-style": [/^(normal|italic)$/i],
  "text-decoration": [/^(none|underline|line-through)$/i],
};

const LINK = /^(https?:|mailto:)/i;
const IMAGE = /^https:\/\//i;

/** Only the allowed properties with plain values ("" when none is left). */
export function cleanNoticeStyle(style: string): string {
  return style
    .split(";")
    .map((decl) => {
      const i = decl.indexOf(":");
      if (i < 0) return null;
      const prop = decl.slice(0, i).trim().toLowerCase();
      const value = decl.slice(i + 1).trim();
      return STYLES[prop]?.some((re) => re.test(value)) ? `${prop}:${value}` : null;
    })
    .filter(Boolean)
    .join(";");
}

let purifier: ReturnType<typeof DOMPurify> | null = null;

/** Its own DOMPurify instance, so these hooks never touch the mail sanitizer or the composer. */
function getPurifier(): ReturnType<typeof DOMPurify> {
  if (purifier) return purifier;
  const p = DOMPurify(window);
  p.addHook("afterSanitizeAttributes", (node) => {
    const el = node as Element;
    if (!el.getAttribute) return;
    const style = el.getAttribute("style");
    if (style !== null) {
      const clean = cleanNoticeStyle(style);
      if (clean) el.setAttribute("style", clean);
      else el.removeAttribute("style");
    }
    if (el.tagName === "A") {
      const href = el.getAttribute("href");
      if (href !== null && !LINK.test(href.trim())) el.removeAttribute("href");
      el.setAttribute("target", "_blank");
      el.setAttribute("rel", "noopener noreferrer");
    }
    if (el.tagName === "IMG") {
      const src = el.getAttribute("src");
      if (src === null || !IMAGE.test(src.trim())) el.removeAttribute("src");
      el.removeAttribute("srcset");
    }
  });
  purifier = p;
  return p;
}

/** The notice's HTML, safe to put in the page. "" outside a browser. */
export function sanitizeNoticeHtml(html: string): string {
  if (typeof window === "undefined" || !html) return "";
  const body = getPurifier().sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:)/i,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    ALLOW_UNKNOWN_PROTOCOLS: false,
    // Dropped with the text inside them, as on the server (DOMPurify already does so for script, style, iframe, svg…)
    ADD_FORBID_CONTENTS: ["button", "select", "textarea", "option", "object", "embed", "frameset", "frame"],
    RETURN_DOM: true,
  }) as HTMLElement;
  // An image left with no src (http:, data:…) is dropped rather than shown broken
  body.querySelectorAll("img:not([src])").forEach((img) => img.remove());
  return body.innerHTML.trim();
}

/** The text of an HTML notice (block ends as line breaks), for one-line summaries. "" outside a browser. */
export function noticeHtmlText(html: string): string {
  const clean = sanitizeNoticeHtml(html);
  if (!clean) return "";
  const withBreaks = clean
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|blockquote|pre|tr|table|ul|ol)>/gi, "$&\n");
  const doc = new DOMParser().parseFromString(withBreaks, "text/html");
  return (doc.body.textContent ?? "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
