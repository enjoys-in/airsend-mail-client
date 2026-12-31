/**
 * A mail's HTML made safe to show (the mail frame, mail-frame-doc.ts), as imap-web does it:
 *
 * - DOMPurify on the body: no scripts, event handlers, forms, frames, <meta> (a refresh would take the frame
 *   anywhere), <link> or <base>. The mail's own <style> blocks are kept (newsletters lay themselves out with them),
 *   without @import; the frame's CSP lets no style, font or image load from anywhere unless images are allowed.
 * - Remote images, unless allowed: each becomes a small "Image hidden" placeholder (data-blocked-src keeps the
 *   address), and the count says so, for the "Show images" banner. Background images in attributes go too.
 * - A reply's quoted history (Gmail, Apple Mail, Yahoo, Outlook) folds into "…", but only when the mail says
 *   something before it, so a forwarded mail or one that is all quote is never hidden.
 */
import DOMPurify from "dompurify";

export interface SanitizedMail {
  /** The body's HTML, safe. */
  html: string;
  /** The mail's own CSS (its <style> blocks), without @import. */
  css: string;
  /** Remote images left out (0 when images are allowed). */
  blockedImages: number;
}

const REMOTE = /^\s*(https?:)?\/\//i;
const CSS_REMOTE = /url\(\s*(['"]?)\s*(https?:)?\/\//i;

const PLACEHOLDER = `data:image/svg+xml;utf8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='112' height='24'><rect width='112' height='24' rx='4' fill='#888' fill-opacity='0.12'/><text x='56' y='16' text-anchor='middle' fill='#888' font-family='sans-serif' font-size='11'>Image hidden</text></svg>",
)}`;

/** Where a reply's quoted history starts, by client. */
const QUOTE_SELECTORS = [
  ".gmail_quote",
  "blockquote[type='cite']",
  ".yahoo_quoted",
  "#divRplyFwdMsg",
  "#appendonsend",
];

const stripImports = (css: string) => css.replace(/@import[^;]*;?/gi, "");

/** Folds the quoted history into a closed <details>, when there is text before it. */
function foldQuote(body: HTMLElement): void {
  const quote = body.querySelector(QUOTE_SELECTORS.join(","));
  if (!quote || quote === body) return;
  // Text of the mail before the quote: nothing, and the quote is the mail (a forward), so it stays open
  const range = body.ownerDocument.createRange();
  range.setStart(body, 0);
  range.setEndBefore(quote);
  if (!range.toString().trim()) return;
  // Outlook's history is no element of its own: it runs from its marker to the end of the mail
  const outlook = quote.id === "divRplyFwdMsg" || quote.id === "appendonsend";
  const first = quote.id === "appendonsend" ? quote.nextElementSibling : quote;
  if (!first?.parentNode) return;
  const doc = body.ownerDocument;
  const details = doc.createElement("details");
  details.className = "as-quote";
  const summary = doc.createElement("summary");
  summary.title = "Show the earlier messages";
  summary.textContent = "•••";
  details.appendChild(summary);
  first.parentNode.insertBefore(details, first);
  if (!outlook) {
    details.appendChild(first);
    return;
  }
  let node: ChildNode | null = first;
  while (node) {
    const next: ChildNode | null = node.nextSibling;
    details.appendChild(node);
    node = next;
  }
}

export function sanitizeMailHtml(html: string, { allowRemoteImages = false } = {}): SanitizedMail {
  if (typeof window === "undefined" || !html) return { html: html ?? "", css: "", blockedImages: 0 };
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const css = Array.from(parsed.querySelectorAll("style"))
    .map((style) => stripImports(style.textContent ?? ""))
    .join("\n");

  let blockedImages = 0;
  const purify = DOMPurify(window);
  purify.addHook("afterSanitizeAttributes", (node) => {
    const el = node as Element;
    if (!el.getAttribute) return;
    if (el.tagName === "A") {
      // Links open outside the mail, never in the frame
      el.setAttribute("target", "_blank");
      el.setAttribute("rel", "noopener noreferrer");
    }
    if (allowRemoteImages) return;
    if (el.tagName === "IMG") {
      const src = el.getAttribute("src") ?? "";
      if (REMOTE.test(src)) {
        el.setAttribute("data-blocked-src", src);
        el.setAttribute("src", PLACEHOLDER);
        el.removeAttribute("srcset");
        el.setAttribute("alt", el.getAttribute("alt") || "Image hidden");
        blockedImages++;
      }
    }
    const background = el.getAttribute("background");
    if (background && REMOTE.test(background)) {
      el.removeAttribute("background");
      blockedImages++;
    }
    const style = el.getAttribute("style");
    if (style && CSS_REMOTE.test(style)) blockedImages++;
  });
  const body = purify.sanitize(parsed.body.innerHTML, {
    WHOLE_DOCUMENT: false,
    RETURN_DOM: true,
    FORBID_TAGS: ["style", "form", "input", "button", "textarea", "select", "option", "iframe", "frame", "object", "embed", "meta", "link", "base", "audio", "video", "source"],
    FORBID_ATTR: ["srcdoc", "formaction", "action", "ping"],
    ADD_ATTR: ["target"],
  }) as HTMLElement;
  purify.removeHook("afterSanitizeAttributes");
  if (!allowRemoteImages && CSS_REMOTE.test(css)) blockedImages++;

  foldQuote(body);
  return { html: body.innerHTML, css, blockedImages };
}
