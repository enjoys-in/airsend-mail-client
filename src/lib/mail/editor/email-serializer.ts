/**
 * Turns the composer's document (TipTap/ProseMirror JSON) into HTML that mail clients show as the
 * writer saw it: every style inline, no classes that need a stylesheet, tables for tables, images
 * capped to the message width. The output also parses back into the editor (drafts, replies):
 * structure stays semantic and the few editor-only details travel in data-* attributes.
 *
 * Pure and DOM-free so it can run in tests and workers.
 */
import type { JSONContent } from "@tiptap/core";
import { escapeAttr, escapeText, finishPlainText, htmlToPlainText, stringifyStyle } from "./html-tree";
import { BODY_ATTR, CHECKBOX_GLYPH_ATTR, QUOTE_ATTR, SIGNATURE_ATTR } from "./mail-content";
import { isSafeHref, isSafeImageSrc } from "./paste-sanitizer";

export interface EmailSerializeOptions {
  /** Default font of the message (settings → composing). */
  fontFamily?: string;
  /** Default font size, e.g. "14px". */
  fontSize?: string;
  /** Unicode character for an emoji node's name. */
  resolveEmoji?: (name: string) => string | undefined;
  /** Writing direction of the message (settings → composing.text_direction): "rtl" sets dir="rtl". */
  direction?: "ltr" | "rtl";
  /**
   * Uploaded inline images to send as MIME parts: file id → Content-ID. Their src becomes
   * `cid:<id>` (recipients cannot load the app's authenticated preview address). Without it
   * (drafts, the local Sent copy) images keep their preview address and a data-file-id.
   */
  inlineImages?: Map<string, string>;
}

const FILE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** File id of an uploaded image (the editor's fileId attribute), or null. */
export const imageFileId = (attrs: Record<string, any> | undefined): string | null =>
  typeof attrs?.fileId === "string" && FILE_ID.test(attrs.fileId) ? attrs.fileId.toLowerCase() : null;

export interface InlineImagePart {
  file_id: string;
  cid: string;
}

/**
 * The uploaded images still in the document, each with a Content-ID, in document order.
 * An image used twice is one part.
 */
export function collectInlineImages(doc: JSONContent): { parts: InlineImagePart[]; map: Map<string, string> } {
  const map = new Map<string, string>();
  const visit = (n: JSONContent) => {
    if (n.type === "image") {
      const id = imageFileId(n.attrs);
      if (id && !map.has(id)) map.set(id, `img-${map.size + 1}.${id.slice(0, 8)}@airsend`);
    }
    (n.content ?? []).forEach(visit);
  };
  visit(doc);
  return { parts: [...map].map(([file_id, cid]) => ({ file_id, cid })), map };
}

/** Names of the editor's custom nodes and marks, shared with the TipTap extensions. */
export const RAW_BLOCK_NODE = "mailRawBlock";
export const AI_DRAFT_MARK = "aiDraft";

const FONT_STACKS: Record<string, string> = {
  inter: "Inter, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  roboto: "Roboto, 'Segoe UI', Helvetica, Arial, sans-serif",
  "segoe ui": "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  arial: "Arial, Helvetica, sans-serif",
  calibri: "Calibri, Carlito, 'Segoe UI', Arial, sans-serif",
  helvetica: "Helvetica, Arial, sans-serif",
  verdana: "Verdana, Geneva, sans-serif",
  tahoma: "Tahoma, Verdana, sans-serif",
  "trebuchet ms": "'Trebuchet MS', Helvetica, sans-serif",
  "times new roman": "'Times New Roman', Times, serif",
  georgia: "Georgia, 'Times New Roman', serif",
  garamond: "Garamond, Georgia, serif",
  "courier new": "'Courier New', Courier, monospace",
};

/** A CSS font-family list for a font name, with fallbacks mail clients have. */
export function fontStack(font: string | undefined): string | undefined {
  if (!font) return undefined;
  const clean = font.replace(/[;"<>{}]/g, "").trim();
  if (!clean) return undefined;
  if (clean.includes(",")) return clean;
  return FONT_STACKS[clean.toLowerCase()] ?? (/\s/.test(clean) ? `'${clean}', sans-serif` : `${clean}, sans-serif`);
}

const CSS_VALUE = /^[#(),.%\w\s'-]{1,120}$/;
const cssValue = (v: unknown): string | undefined => (typeof v === "string" && CSS_VALUE.test(v) ? v.trim() : undefined);

const ALIGNS = new Set(["left", "center", "right", "justify"]);
const alignStyle = (attrs: Record<string, any> | undefined) =>
  attrs?.textAlign && ALIGNS.has(attrs.textAlign) && attrs.textAlign !== "left" ? attrs.textAlign : undefined;

const STYLE = {
  p: "margin:0;",
  h1: "margin:0 0 8px 0;font-size:26px;line-height:1.25;font-weight:700;",
  h2: "margin:0 0 6px 0;font-size:21px;line-height:1.3;font-weight:700;",
  h3: "margin:0 0 4px 0;font-size:17px;line-height:1.35;font-weight:700;",
  h4: "margin:0 0 4px 0;font-size:15px;line-height:1.4;font-weight:700;",
  list: "margin:0 0 0 0;padding-left:24px;",
  li: "margin:0;",
  taskList: "margin:0;padding-left:0;list-style:none;",
  taskItem: "margin:0;list-style:none;",
  blockquote: "margin:0 0 0 4px;padding:0 0 0 12px;border-left:3px solid #d0d7de;color:#57606a;",
  pre: "margin:8px 0;padding:12px;background-color:#f6f8fa;border:1px solid #e5e7eb;border-radius:6px;font-family:Consolas,Menlo,Monaco,'Courier New',monospace;font-size:13px;line-height:1.45;white-space:pre-wrap;word-wrap:break-word;color:#1f2328;",
  code: "font-family:Consolas,Menlo,Monaco,'Courier New',monospace;font-size:90%;background-color:#f3f4f6;padding:1px 4px;border-radius:4px;",
  hr: "border:0;border-top:1px solid #d0d7de;margin:16px 0;height:0;",
  table: "border-collapse:collapse;border-spacing:0;width:100%;max-width:100%;margin:8px 0;",
  td: "border:1px solid #d0d7de;padding:6px 10px;vertical-align:top;text-align:left;",
  th: "border:1px solid #d0d7de;padding:6px 10px;vertical-align:top;text-align:left;background-color:#f6f8fa;font-weight:700;",
  a: "color:#1a73e8;text-decoration:underline;",
  mention: "color:#1a73e8;font-weight:600;",
  img: "max-width:100%;height:auto;border:0;outline:none;text-decoration:none;",
  mark: "background-color:#fef08a;color:inherit;",
};

type Ctx = { opts: EmailSerializeOptions };

function renderText(node: JSONContent): string {
  let html = escapeText(node.text ?? "");
  // Marks are applied innermost-first so links end up around the formatted text.
  const marks = [...(node.marks ?? [])].sort((a, b) => (a.type === "link" ? 1 : 0) - (b.type === "link" ? 1 : 0));
  for (const mark of marks) html = applyMark(mark, html);
  return html;
}

function applyMark(mark: { type: string; attrs?: Record<string, any> }, inner: string): string {
  const a = mark.attrs ?? {};
  switch (mark.type) {
    case "bold":
      return `<strong>${inner}</strong>`;
    case "italic":
      return `<em>${inner}</em>`;
    case "underline":
      return `<u>${inner}</u>`;
    case "strike":
      return `<s>${inner}</s>`;
    case "subscript":
      return `<sub>${inner}</sub>`;
    case "superscript":
      return `<sup>${inner}</sup>`;
    case "code":
      return `<code style="${STYLE.code}">${inner}</code>`;
    case "highlight": {
      const color = cssValue(a.color);
      const style = color ? `background-color:${color};color:inherit;` : STYLE.mark;
      return `<mark${color ? ` data-color="${escapeAttr(color)}"` : ""} style="${escapeAttr(style)}">${inner}</mark>`;
    }
    case "textStyle": {
      const style = stringifyStyle({
        color: cssValue(a.color),
        "background-color": cssValue(a.backgroundColor),
        "font-family": fontStack(cssValue(a.fontFamily)),
        "font-size": cssValue(a.fontSize),
        "line-height": cssValue(a.lineHeight),
      });
      return style ? `<span style="${escapeAttr(style)}">${inner}</span>` : inner;
    }
    case "link": {
      const href = typeof a.href === "string" ? a.href.trim() : "";
      if (!isSafeHref(href)) return inner;
      return `<a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer" style="${STYLE.a}">${inner}</a>`;
    }
    // Marks that exist only while editing (AI suggestions) carry no formatting.
    default:
      return inner;
  }
}

function children(node: JSONContent, ctx: Ctx): string {
  return (node.content ?? []).map((c) => renderNode(c, ctx)).join("");
}

function blockStyle(base: string, attrs: Record<string, any> | undefined): string {
  const align = alignStyle(attrs);
  return align ? `${base}text-align:${align};` : base;
}

function renderNode(node: JSONContent, ctx: Ctx): string {
  const a = node.attrs ?? {};
  switch (node.type) {
    case "doc":
      return children(node, ctx);
    case "text":
      return renderText(node);
    case "paragraph": {
      const inner = children(node, ctx);
      // An empty paragraph is a blank line; <br> keeps clients from collapsing it.
      return `<p style="${blockStyle(STYLE.p, a)}">${inner || "<br>"}</p>`;
    }
    case "heading": {
      const level = Math.min(Math.max(Number(a.level) || 1, 1), 4) as 1 | 2 | 3 | 4;
      return `<h${level} style="${blockStyle(STYLE[`h${level}`], a)}">${children(node, ctx) || "<br>"}</h${level}>`;
    }
    case "hardBreak":
      return "<br>";
    case "bulletList":
      return `<ul style="${STYLE.list}">${children(node, ctx)}</ul>`;
    case "orderedList": {
      const start = Number(a.start) > 1 ? ` start="${Number(a.start)}"` : "";
      const type = typeof a.type === "string" && /^[1aAiI]$/.test(a.type) ? ` type="${a.type}"` : "";
      return `<ol${start}${type} style="${STYLE.list}">${children(node, ctx)}</ol>`;
    }
    case "listItem":
      return `<li style="${STYLE.li}">${children(node, ctx)}</li>`;
    case "taskList":
      return `<ul data-type="taskList" style="${STYLE.taskList}">${children(node, ctx)}</ul>`;
    case "taskItem": {
      const checked = a.checked === true;
      const glyph = `<span ${CHECKBOX_GLYPH_ATTR}="1" style="font-family:'Segoe UI Symbol','Apple Symbols',sans-serif;">${checked ? "☑" : "☐"}</span>&nbsp;`;
      // The glyph goes inside the first paragraph so it sits on the item's first line.
      const content = node.content ?? [];
      const [first, ...rest] = content;
      const firstHtml =
        first && first.type === "paragraph"
          ? `<p style="${blockStyle(STYLE.p, first.attrs)}">${glyph}${children(first, ctx)}</p>`
          : glyph + (first ? renderNode(first, ctx) : "");
      const restHtml = rest.map((c) => renderNode(c, ctx)).join("");
      const done = checked ? "color:#6b7280;" : "";
      return `<li data-type="taskItem" data-checked="${checked}" style="${STYLE.taskItem}${done}">${firstHtml}${restHtml}</li>`;
    }
    case "blockquote":
      return `<blockquote style="${STYLE.blockquote}">${children(node, ctx)}</blockquote>`;
    case "codeBlock": {
      const lang = typeof a.language === "string" && /^[\w+#-]{1,30}$/.test(a.language) ? a.language : "";
      const text = (node.content ?? []).map((c) => c.text ?? "").join("");
      // language-* only tells the editor which highlighting to use when the draft reopens.
      return `<pre style="${STYLE.pre}"><code${lang ? ` class="language-${lang}"` : ""}>${escapeText(text)}</code></pre>`;
    }
    case "horizontalRule":
      return `<hr style="${STYLE.hr}">`;
    case "image": {
      const fileId = imageFileId(a);
      const cid = fileId ? ctx.opts.inlineImages?.get(fileId) : undefined;
      const src = cid ? `cid:${cid}` : typeof a.src === "string" ? a.src : "";
      if (!isSafeImageSrc(src) || src.startsWith("blob:")) return "";
      // Kept outside sends so a reopened draft still knows which upload the image is.
      const fileAttr = fileId && !cid ? ` data-file-id="${fileId}"` : "";
      const width = Number(a.width) > 0 ? Math.round(Number(a.width)) : 0;
      const height = Number(a.height) > 0 ? Math.round(Number(a.height)) : 0;
      const alt = typeof a.alt === "string" ? a.alt : "";
      const title = typeof a.title === "string" && a.title ? ` title="${escapeAttr(a.title)}"` : "";
      // Outlook sizes images by the width attribute; everyone else by the (capped) CSS width.
      const style = `${STYLE.img}${width ? `width:${width}px;` : ""}display:inline-block;`;
      return `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}"${title}${fileAttr}${width ? ` width="${width}"` : ""}${width && height ? ` height="${height}"` : ""} style="${style}">`;
    }
    case "table": {
      const rows = children(node, ctx);
      return `<table cellpadding="0" cellspacing="0" border="0" style="${STYLE.table}"><tbody>${rows}</tbody></table>`;
    }
    case "tableRow":
      return `<tr>${children(node, ctx)}</tr>`;
    case "tableCell":
    case "tableHeader": {
      const tag = node.type === "tableHeader" ? "th" : "td";
      const colspan = Number(a.colspan) > 1 ? ` colspan="${Number(a.colspan)}"` : "";
      const rowspan = Number(a.rowspan) > 1 ? ` rowspan="${Number(a.rowspan)}"` : "";
      const widths = Array.isArray(a.colwidth) ? a.colwidth.filter((w: unknown) => Number(w) > 0) : [];
      const width = widths.length ? widths.reduce((s: number, w: number) => s + Number(w), 0) : 0;
      const style = `${tag === "th" ? STYLE.th : STYLE.td}${width ? `width:${width}px;` : ""}`;
      return `<${tag}${colspan}${rowspan}${width ? ` width="${width}"` : ""} style="${style}">${children(node, ctx) || "<br>"}</${tag}>`;
    }
    case "mention": {
      const id = typeof a.id === "string" ? a.id : "";
      const label = typeof a.label === "string" && a.label ? a.label : id;
      return `<span data-type="mention" data-id="${escapeAttr(id)}" data-label="${escapeAttr(label)}" style="${STYLE.mention}">@${escapeText(label)}</span>`;
    }
    case "emoji": {
      const name = typeof a.name === "string" ? a.name : "";
      const char = ctx.opts.resolveEmoji?.(name);
      return char ? escapeText(char) : name ? `:${escapeText(name)}:` : "";
    }
    case RAW_BLOCK_NODE: {
      const html = typeof a.html === "string" ? a.html : "";
      if (!html) return "";
      const marker = a.kind === "signature" ? SIGNATURE_ATTR : QUOTE_ATTR;
      // The original is passed through untouched; the marker lets the composer find it again.
      return `<div ${marker}="1">${html}</div>`;
    }
    default:
      // Unknown block: keep its text rather than lose it.
      return node.content ? children(node, ctx) : node.text ? escapeText(node.text) : "";
  }
}

/** Email-safe HTML of the whole document. */
export function serializeEmailHtml(doc: JSONContent, opts: EmailSerializeOptions = {}): string {
  const body = renderNode(doc, { opts });
  const style = stringifyStyle({
    "font-family": fontStack(opts.fontFamily),
    "font-size": cssValue(opts.fontSize),
    "line-height": "1.5",
  });
  const dir = opts.direction === "rtl" ? ' dir="rtl"' : "";
  return `<div ${BODY_ATTR}="1"${dir} style="${escapeAttr(style)}">${body}</div>`;
}

/** True when the document has nothing a reader would see (ignoring quote and signature). */
export function isDocEmpty(doc: JSONContent): boolean {
  const visit = (n: JSONContent): boolean => {
    if (n.type === RAW_BLOCK_NODE) return true;
    if (n.type === "text") return !(n.text ?? "").trim();
    if (n.type === "image" || n.type === "horizontalRule" || n.type === "mention" || n.type === "emoji" || n.type === "table") return false;
    return (n.content ?? []).every(visit);
  };
  return visit(doc);
}

/** Plain-text alternative of the document. */
export function docToPlainText(doc: JSONContent, opts: Pick<EmailSerializeOptions, "resolveEmoji"> = {}): string {
  return finishPlainText(textOf(doc, opts));
}

function inlineText(node: JSONContent, opts: Pick<EmailSerializeOptions, "resolveEmoji">): string {
  return (node.content ?? []).map((c) => textOf(c, opts)).join("");
}

function textOf(node: JSONContent, opts: Pick<EmailSerializeOptions, "resolveEmoji">): string {
  const a = node.attrs ?? {};
  switch (node.type) {
    case "text": {
      const text = node.text ?? "";
      const link = node.marks?.find((m) => m.type === "link");
      const href = typeof link?.attrs?.href === "string" ? link.attrs.href : "";
      const bare = href.replace(/^mailto:/i, "");
      return href && text.trim() !== href && text.trim() !== bare ? `${text} <${bare}>` : text;
    }
    case "hardBreak":
      return "\n";
    case "paragraph":
    case "heading":
      return `${inlineText(node, opts)}\n`;
    case "bulletList":
    case "orderedList":
    case "taskList": {
      let n = Number(a.start) || 1;
      return (
        (node.content ?? [])
          .map((item) => {
            const marker =
              node.type === "taskList" ? (item.attrs?.checked ? "[x] " : "[ ] ") : node.type === "orderedList" ? `${n++}. ` : "- ";
            const body = finishPlainText((item.content ?? []).map((c) => textOf(c, opts)).join(""));
            return marker + body.split("\n").join("\n   ");
          })
          .join("\n") + "\n"
      );
    }
    case "blockquote": {
      const inner = finishPlainText(inlineText(node, opts));
      return inner.split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n") + "\n";
    }
    case "codeBlock":
      return `${(node.content ?? []).map((c) => c.text ?? "").join("")}\n`;
    case "horizontalRule":
      return "----------\n";
    case "image":
      return a.alt ? `[${a.alt}]` : "";
    case "table":
      return `${(node.content ?? []).map((row) => (row.content ?? []).map((cell) => finishPlainText(inlineText(cell, opts))).join("\t")).join("\n")}\n`;
    case "mention":
      return `@${a.label || a.id || ""}`;
    case "emoji":
      return opts.resolveEmoji?.(a.name) ?? (a.name ? `:${a.name}:` : "");
    case RAW_BLOCK_NODE: {
      const text = htmlToPlainText(typeof a.html === "string" ? a.html : "");
      if (a.kind === "signature") return `\n-- \n${text}\n`;
      return `\n${text.split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n")}\n`;
    }
    default:
      return inlineText(node, opts);
  }
}
