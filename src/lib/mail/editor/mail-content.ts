/**
 * How the composer stores the parts of a message that the editor must not rewrite: the quoted
 * original of a reply/forward and the signature. Both travel inside marker <div>s so a draft (or a
 * reply prefilled by the mail view) can be split back into editable body + untouched blocks.
 */
import { type HElement, type HNode, parseHtml, parseStyle } from "./html-tree";

export const BODY_ATTR = "data-airsend-body";
export const QUOTE_ATTR = "data-airsend-quote";
export const SIGNATURE_ATTR = "data-airsend-signature";
/** Marks the ☐/☑ glyph the serializer puts before a checklist item for clients that drop list styles. */
export const CHECKBOX_GLYPH_ATTR = "data-airsend-checkbox";

const IMAGE_DATA_URL = /^\s*data:image\/(png|jpe?g|gif|webp|bmp|svg\+xml);base64,[a-z0-9+/=\s]+$/i;

/** A drawn or uploaded signature is stored as the image's bare data: URL. */
export const isImageSignature = (line: string | null | undefined): boolean => IMAGE_DATA_URL.test(line ?? "");

/** A signature's HTML: an image signature as an <img>, any other as it is. The API attaches the image on send. */
export const signatureHtml = (line: string): string =>
  isImageSignature(line) ? `<img src="${line.replace(/\s+/g, "")}" alt="Signature" style="max-width:100%;max-height:96px;">` : line;

export interface SplitMailHtml {
  /** Editable part, for the editor to parse. */
  body: string;
  /** The quoted original, exactly as given; null when there is none. */
  quote: string | null;
  /** The signature's HTML; null when there is none. */
  signature: string | null;
}

/** True for the quote block other clients and older Airsend versions wrote. */
function isLegacyQuote(el: HElement): boolean {
  if (el.attrs[QUOTE_ATTR] !== undefined) return true;
  if (el.tag === "blockquote" && (el.attrs.type ?? "").toLowerCase() === "cite") return true;
  const cls = ` ${el.attrs.class ?? ""} `;
  if (/\s(gmail_quote|gmail_extra|yahoo_quoted|moz-cite-prefix|OutlookMessageHeader)\s/.test(cls)) return true;
  if (el.attrs.id === "divRplyFwdMsg" || el.attrs.id === "appendonsend") return true;
  if (el.tag === "div") {
    // buildReplyBody / buildForwardBody before the marker attribute existed.
    const style = parseStyle(el.attrs.style);
    const border = (style["border-left"] ?? "").replace(/\s+/g, " ").toLowerCase();
    if (border === "2px solid #ccc" && style["padding-left"] === "12px") return true;
  }
  return false;
}

/** The serializer wraps the whole message in a styled body <div>: its children are the top level. */
function topLevel(nodes: HNode[]): HNode[] {
  const elements = nodes.filter((n) => !(n.type === "text" && !n.text.trim()) && n.type !== "comment");
  const only = elements.length === 1 ? elements[0] : null;
  return only && only.type === "element" && only.attrs[BODY_ATTR] !== undefined ? only.children : nodes;
}

/** Splits stored/prefilled message HTML into editable body, quoted original and signature. */
export function splitMailHtml(html: string): SplitMailHtml {
  const nodes = topLevel(parseHtml(html));
  let quote: string | null = null;
  let signature: string | null = null;
  const bodyParts: string[] = [];

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.type === "element" && signature === null && node.attrs[SIGNATURE_ATTR] !== undefined) {
      signature = html.slice(node.innerStart, node.innerEnd);
      continue;
    }
    if (node.type === "element" && isLegacyQuote(node)) {
      // Our own wrapper holds the original exactly; for older/foreign markup everything from the
      // quote on belongs to the original message.
      quote =
        node.attrs[QUOTE_ATTR] !== undefined
          ? html.slice(node.innerStart, node.innerEnd)
          : html.slice(node.start, nodes[nodes.length - 1].end);
      break;
    }
    bodyParts.push(html.slice(node.start, node.end));
  }

  const body = bodyParts
    .join("")
    .replace(new RegExp(`<span ${CHECKBOX_GLYPH_ATTR}(="[^"]*")?[^>]*>[^<]*</span>(&nbsp;|\\u00a0| )?`, "g"), "");
  return { body, quote, signature };
}
