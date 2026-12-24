/**
 * Cleans HTML pasted into the mail composer from Word, Google Docs and web pages.
 *
 * Kept: structure (paragraphs, headings, lists, quotes, tables, code, links, images with a
 * web/data/cid address) and basic formatting (bold, italic, underline, strike, sub/superscript,
 * text colour, background colour, alignment). Styles that only mean formatting, such as Google
 * Docs' `font-weight:700` spans, become the matching tags.
 * Dropped: scripts, styles, comments, Office XML, classes, ids, event handlers, every other style
 * and attribute, unsafe links. Word's `mso-list` paragraphs become real lists.
 */
import { type HElement, type HNode, parseHtml, parseStyle, renderHtml, stringifyStyle, textContent } from "./html-tree";

const DROP_WITH_CONTENT = new Set([
  "script", "style", "head", "title", "meta", "link", "base", "iframe", "frame", "frameset", "object", "embed",
  "applet", "noscript", "template", "svg", "math", "form", "input", "button", "select", "option", "textarea",
  "canvas", "audio", "video", "source", "track", "xml", "o:p", "map", "area", "dialog", "portal",
]);

/** Tags kept (with the attributes listed in KEEP_ATTRS). */
const KEEP = new Set([
  "p", "div", "br", "h1", "h2", "h3", "h4", "h5", "h6", "strong", "em", "u", "s", "sub", "sup", "a", "ul", "ol",
  "li", "blockquote", "pre", "code", "hr", "img", "table", "thead", "tbody", "tfoot", "tr", "td", "th", "mark", "span",
]);

/** Tags rewritten to a kept one. */
const RENAME: Record<string, string> = {
  b: "strong", i: "em", strike: "s", del: "s", ins: "u", cite: "em", dfn: "em", var: "em", tt: "code", kbd: "code",
  samp: "code", section: "div", article: "div", header: "div", footer: "div", main: "div", nav: "div", aside: "div",
  address: "div", figure: "div", figcaption: "p", center: "div", caption: "p", dt: "p", dd: "p", dl: "div",
  h7: "h6", listing: "pre", plaintext: "pre", xmp: "pre",
};

const KEEP_ATTRS: Record<string, string[]> = {
  a: ["href", "title"],
  img: ["src", "alt", "title", "width", "height"],
  td: ["colspan", "rowspan"],
  th: ["colspan", "rowspan"],
  ol: ["start", "type"],
};

const BLOCKS = new Set(["p", "div", "h1", "h2", "h3", "h4", "h5", "h6", "li", "blockquote", "pre", "td", "th"]);

const DEFAULT_COLORS = /^(#000|#000000|black|windowtext|inherit|initial|currentcolor|rgb\(0,\s*0,\s*0\)|rgba\(0,\s*0,\s*0,\s*1\)|auto)$/i;
const NO_BACKGROUND = /^(transparent|#fff|#ffffff|white|inherit|initial|none|rgba\(\d+,\s*\d+,\s*\d+,\s*0\)|rgb\(255,\s*255,\s*255\)|auto)$/i;
const SAFE_COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\)|[a-z]{3,20})$/i;

export function isSafeHref(href: string): boolean {
  const v = href.trim();
  if (!v) return false;
  if (/^(https?:|mailto:|tel:)/i.test(v)) return true;
  if (/^#/.test(v)) return true;
  // Relative links mean nothing in an email.
  return false;
}

export function isSafeImageSrc(src: string): boolean {
  const v = src.trim();
  return /^https?:\/\//i.test(v) || /^data:image\/(png|jpe?g|gif|webp|bmp);base64,/i.test(v) || /^cid:/i.test(v) || /^blob:/i.test(v);
}

/** Formatting carried by an element's style, turned into tags and the styles worth keeping. */
function readStyle(el: HElement) {
  const style = parseStyle(el.attrs.style);
  const weight = style["font-weight"];
  const decoration = `${style["text-decoration"] ?? ""} ${style["text-decoration-line"] ?? ""}`.toLowerCase();
  const color = style.color && SAFE_COLOR.test(style.color) && !DEFAULT_COLORS.test(style.color) ? style.color : undefined;
  const bgRaw = style["background-color"] ?? (style.background && SAFE_COLOR.test(style.background) ? style.background : undefined);
  const background = bgRaw && SAFE_COLOR.test(bgRaw) && !NO_BACKGROUND.test(bgRaw) ? bgRaw : undefined;
  const align = style["text-align"]?.toLowerCase();
  return {
    bold: weight !== undefined && (/^bold(er)?$/i.test(weight) || Number(weight) >= 600),
    notBold: weight !== undefined && (/^normal$/i.test(weight) || (Number(weight) > 0 && Number(weight) < 600)),
    italic: /^(italic|oblique)/i.test(style["font-style"] ?? ""),
    underline: decoration.includes("underline"),
    strike: decoration.includes("line-through"),
    sup: /^super/i.test(style["vertical-align"] ?? ""),
    sub: /^sub/i.test(style["vertical-align"] ?? ""),
    color,
    background,
    align: align && ["left", "center", "right", "justify"].includes(align) && align !== "left" ? align : undefined,
    msoList: style["mso-list"],
  };
}

function el(tag: string, children: HNode[], attrs: Record<string, string> = {}): HElement {
  return { type: "element", tag, attrs, children, start: 0, innerStart: 0, innerEnd: 0, end: 0 };
}

function wrap(children: HNode[], tags: string[]): HNode[] {
  let out = children;
  for (const tag of tags.reverse()) out = [el(tag, out)];
  return out;
}

function cleanNodes(nodes: HNode[]): HNode[] {
  const out: HNode[] = [];
  for (const node of nodes) {
    if (node.type === "comment") continue;
    if (node.type === "text") {
      out.push(node);
      continue;
    }
    out.push(...cleanElement(node));
  }
  return groupWordLists(out);
}

function cleanElement(node: HElement): HNode[] {
  const raw = node.tag;
  if (DROP_WITH_CONTENT.has(raw) || /^(w|v|m|st\d*):/.test(raw)) return [];
  // Word's bullet glyph + spacing before a list paragraph's text.
  if (/mso-list:\s*ignore/i.test(node.attrs.style ?? "")) return [];

  const fmt = readStyle(node);
  let tag = RENAME[raw] ?? raw;
  // Google Docs wraps the whole clipboard in <b style="font-weight:normal" id="docs-internal-guid-…">.
  if ((raw === "b" || raw === "strong") && fmt.notBold) tag = "#unwrap";
  if (!KEEP.has(tag) && tag !== "#unwrap") tag = "#unwrap";

  let children = cleanNodes(node.children);

  if (tag === "img") {
    const src = node.attrs.src ?? "";
    if (!isSafeImageSrc(src)) return node.attrs.alt ? [{ type: "text", text: node.attrs.alt, start: 0, end: 0 }] : [];
  }
  if (tag === "a") {
    const href = node.attrs.href ?? "";
    if (!isSafeHref(href) || href.startsWith("#")) tag = "#unwrap";
  }

  const attrs: Record<string, string> = {};
  for (const name of KEEP_ATTRS[tag] ?? []) {
    const v = node.attrs[name];
    if (v === undefined) continue;
    if ((name === "width" || name === "height" || name === "colspan" || name === "rowspan" || name === "start") && !/^\d{1,4}$/.test(v)) continue;
    attrs[name] = v;
  }
  if (tag === "a") attrs.href = attrs.href.trim();

  // Styles that only mean a formatting tag.
  const inlineTags: string[] = [];
  if (fmt.bold && !["strong", "h1", "h2", "h3", "h4", "h5", "h6", "th"].includes(tag)) inlineTags.push("strong");
  if (fmt.italic && tag !== "em") inlineTags.push("em");
  if (fmt.underline && tag !== "u" && tag !== "a") inlineTags.push("u");
  if (fmt.strike && tag !== "s") inlineTags.push("s");
  if (fmt.sup && tag !== "sup") inlineTags.push("sup");
  if (fmt.sub && tag !== "sub") inlineTags.push("sub");

  const spanStyle = stringifyStyle({ color: fmt.color, "background-color": fmt.background });
  const blockStyle = BLOCKS.has(tag) && fmt.align ? stringifyStyle({ "text-align": fmt.align }) : "";

  if (tag === "span" || tag === "mark") {
    // A span is only kept for its colours; a mark always means a highlight.
    if (tag === "mark") {
      const style = stringifyStyle({ "background-color": fmt.background, color: fmt.color });
      return [el("mark", wrap(children, inlineTags), style ? { style } : {})];
    }
    children = wrap(children, inlineTags);
    return spanStyle ? [el("span", children, { style: spanStyle })] : children;
  }

  if (BLOCKS.has(tag)) {
    // Formatting a whole block (Word's <p style="font-weight:bold">) applies to its content.
    let inner = wrap(children, inlineTags);
    if (spanStyle) inner = [el("span", inner, { style: spanStyle })];
    if (blockStyle) attrs.style = blockStyle;
    if (tag === "p" && fmt.msoList) {
      attrs["data-mso-list"] = fmt.msoList;
      if (node.attrs["data-list-ordered"]) attrs["data-list-ordered"] = "1";
    }
    return [el(tag, inner, attrs)];
  }

  if (tag === "#unwrap") {
    let inner = wrap(children, inlineTags);
    if (spanStyle) inner = [el("span", inner, { style: spanStyle })];
    return inner;
  }

  return [el(tag, wrap(children, inlineTags), attrs)];
}

/** Turns runs of Word list paragraphs (`mso-list:l0 level1 lfo1`) into <ul>/<ol>. */
function groupWordLists(nodes: HNode[]): HNode[] {
  const out: HNode[] = [];
  let run: { list: HElement; id: string } | null = null;
  for (const node of nodes) {
    const msoList = node.type === "element" && node.tag === "p" ? node.attrs["data-mso-list"] : undefined;
    if (node.type === "text" && !node.text.trim() && run) continue;
    if (!msoList || node.type !== "element") {
      run = null;
      out.push(node);
      continue;
    }
    const id = /l(\d+)/i.exec(msoList)?.[1] ?? "0";
    if (!run || run.id !== id) {
      run = { list: el(node.attrs["data-list-ordered"] === "1" ? "ol" : "ul", []), id };
      out.push(run.list);
    }
    const { "data-mso-list": _drop, "data-list-ordered": _ordered, ...attrs } = node.attrs;
    void _drop;
    void _ordered;
    run.list.children.push(el("li", [el("p", node.children, attrs)]));
  }
  return out;
}

/** Word marks ordered list paragraphs only through the glyph it puts in the mso-list:Ignore span. */
function markOrderedWordLists(nodes: HNode[]) {
  for (const node of nodes) {
    if (node.type !== "element") continue;
    if (node.tag === "p" && /mso-list:/i.test(node.attrs.style ?? "")) {
      const ignore = findFirst(node.children, (n) => /mso-list:\s*ignore/i.test(n.attrs.style ?? ""));
      const glyph = ignore ? textContent(ignore.children).trim() : "";
      if (/^(\d+|[a-z]|[ivxlc]+)[.)]$/i.test(glyph)) node.attrs["data-list-ordered"] = "1";
    }
    markOrderedWordLists(node.children);
  }
}

function findFirst(nodes: HNode[], test: (el: HElement) => boolean): HElement | null {
  for (const n of nodes) {
    if (n.type !== "element") continue;
    if (test(n)) return n;
    const hit = findFirst(n.children, test);
    if (hit) return hit;
  }
  return null;
}

export function sanitizePastedHtml(html: string): string {
  // Copy and paste inside the editor carries ProseMirror's own slice: leave it to ProseMirror.
  if (/data-pm-slice/.test(html)) return html;
  // Word and some pages send a whole document: only the body matters.
  const body = /<body[^>]*>([\s\S]*?)(<\/body>|$)/i.exec(html);
  const source = body ? body[1] : html;
  const tree = parseHtml(source);
  markOrderedWordLists(tree);
  return renderHtml(cleanNodes(tree)).trim();
}
