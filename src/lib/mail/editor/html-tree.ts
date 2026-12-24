/**
 * A small, forgiving HTML parser and printer that needs no DOM, so the composer's paste cleanup,
 * email serializer and quote splitting can run (and be tested) outside the browser.
 *
 * It is not a full HTML5 parser: it understands tags, attributes, comments, raw-text elements
 * (script/style), void elements and the common implicit closes (p, li, td, tr, option). Every
 * element records where it starts and ends in the source, so callers can copy a part of the
 * input byte for byte.
 */

export interface HElement {
  type: "element";
  /** Lower-cased tag name, namespace prefix included (`o:p`, `v:shape`). */
  tag: string;
  /** Attribute values, entities decoded. Names are lower-cased. */
  attrs: Record<string, string>;
  children: HNode[];
  /** Offset of `<` of the start tag. */
  start: number;
  /** Offset just after the start tag's `>`. */
  innerStart: number;
  /** Offset of `<` of the end tag (or the end of the content when there is none). */
  innerEnd: number;
  /** Offset just after the end tag (or innerEnd when there is none). */
  end: number;
}

export interface HText {
  type: "text";
  /** Decoded text. */
  text: string;
  start: number;
  end: number;
}

export interface HComment {
  type: "comment";
  text: string;
  start: number;
  end: number;
}

export type HNode = HElement | HText | HComment;

export const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr",
]);

const RAW_TEXT_TAGS = new Set(["script", "style", "textarea", "title", "xmp", "noscript"]);

/** Opening one of these closes an open element of the listed tags first (only up to the nearest list/table). */
const IMPLICIT_CLOSE: Record<string, string[]> = {
  p: ["p"],
  li: ["li"],
  dt: ["dt", "dd"],
  dd: ["dt", "dd"],
  tr: ["tr"],
  td: ["td", "th"],
  th: ["td", "th"],
  option: ["option"],
  thead: ["tbody", "tfoot"],
  tbody: ["thead", "tbody", "tfoot"],
  tfoot: ["thead", "tbody"],
};
/** Block-level tags that close an open <p>. */
const CLOSES_P = new Set([
  "address", "article", "aside", "blockquote", "div", "dl", "fieldset", "footer", "form", "h1", "h2", "h3", "h4",
  "h5", "h6", "header", "hr", "main", "nav", "ol", "pre", "section", "table", "ul",
]);
const SCOPE_BARRIER = new Set(["ul", "ol", "table", "tbody", "thead", "tfoot", "select", "dl", "blockquote", "div"]);

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", copy: "©", reg: "®", trade: "™",
  hellip: "…", mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", bull: "•",
  middot: "·", euro: "€", pound: "£", yen: "¥", cent: "¢", sect: "§", deg: "°", plusmn: "±", times: "×",
  divide: "÷", laquo: "«", raquo: "»", shy: "\u00ad", ensp: "\u2002", emsp: "\u2003", thinsp: "\u2009",
  zwnj: "\u200c", zwj: "\u200d", iexcl: "¡", iquest: "¿", larr: "←", rarr: "→", uarr: "↑", darr: "↓",
  check: "✓", hearts: "♥",
};

/** Decodes named (common set) and numeric character references. Unknown names are left as written. */
export function decodeEntities(text: string): string {
  if (!text.includes("&")) return text;
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z][a-z0-9]*);?/gi, (whole, body: string) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return whole;
      try {
        return String.fromCodePoint(code);
      } catch {
        return whole;
      }
    }
    const hit = NAMED_ENTITIES[body.toLowerCase()];
    // Named references need their semicolon, except the handful browsers accept without one.
    if (hit === undefined) return whole;
    if (!whole.endsWith(";") && !["amp", "lt", "gt", "quot", "nbsp"].includes(body.toLowerCase())) return whole;
    return hit;
  });
}

export function escapeText(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\u00a0/g, "&nbsp;");
}

export function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const TAG_NAME = /^[a-zA-Z][a-zA-Z0-9:_-]*/;
const ATTR = /^\s*([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/;

export function parseHtml(html: string): HNode[] {
  const root: HElement = { type: "element", tag: "#root", attrs: {}, children: [], start: 0, innerStart: 0, innerEnd: html.length, end: html.length };
  const stack: HElement[] = [root];
  const top = () => stack[stack.length - 1];
  let i = 0;
  let textStart = 0;

  const flushText = (until: number) => {
    if (until > textStart) {
      top().children.push({ type: "text", text: decodeEntities(html.slice(textStart, until)), start: textStart, end: until });
    }
  };

  const closeTo = (index: number, at: number, endAt: number) => {
    // Elements above `index` were left open: they end where their parent ends.
    for (let k = stack.length - 1; k > index; k--) {
      stack[k].innerEnd = at;
      stack[k].end = at;
    }
    const el = stack[index];
    el.innerEnd = at;
    el.end = endAt;
    stack.length = index;
  };

  const findOpen = (tags: string[], barrier = true) => {
    for (let k = stack.length - 1; k > 0; k--) {
      if (tags.includes(stack[k].tag)) return k;
      if (barrier && SCOPE_BARRIER.has(stack[k].tag)) return -1;
    }
    return -1;
  };

  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt === -1) break;
    const next = html[lt + 1];

    if (html.startsWith("<!--", lt)) {
      flushText(lt);
      const close = html.indexOf("-->", lt + 4);
      const end = close === -1 ? html.length : close + 3;
      top().children.push({ type: "comment", text: html.slice(lt + 4, close === -1 ? html.length : close), start: lt, end });
      i = textStart = end;
      continue;
    }
    if (next === "!" || next === "?") {
      // Doctype, CDATA, <?xml …?> processing instructions (Word): dropped.
      flushText(lt);
      const close = html.indexOf(">", lt);
      i = textStart = close === -1 ? html.length : close + 1;
      continue;
    }
    if (next === "/") {
      const m = TAG_NAME.exec(html.slice(lt + 2));
      if (!m) {
        i = lt + 1;
        continue;
      }
      flushText(lt);
      const tag = m[0].toLowerCase();
      const close = html.indexOf(">", lt);
      const end = close === -1 ? html.length : close + 1;
      const k = findOpen([tag], false);
      if (k > 0) closeTo(k, lt, end);
      i = textStart = end;
      continue;
    }
    const m = TAG_NAME.exec(html.slice(lt + 1));
    if (!m) {
      i = lt + 1;
      continue;
    }
    flushText(lt);
    const tag = m[0].toLowerCase();
    let j = lt + 1 + m[0].length;
    const attrs: Record<string, string> = {};
    let selfClosing = false;
    while (j < html.length) {
      const rest = html.slice(j, j + 4096);
      const ws = /^\s*/.exec(rest)![0].length;
      const c = html[j + ws];
      if (c === undefined) {
        j = html.length;
        break;
      }
      if (c === ">") {
        j += ws + 1;
        break;
      }
      if (c === "/" ) {
        if (html[j + ws + 1] === ">") {
          selfClosing = true;
          j += ws + 2;
          break;
        }
        j += ws + 1;
        continue;
      }
      const a = ATTR.exec(rest);
      if (!a || a[0].length === 0) {
        j += ws + 1;
        continue;
      }
      const name = a[1].toLowerCase();
      if (!(name in attrs)) attrs[name] = decodeEntities(a[2] ?? a[3] ?? a[4] ?? "");
      j += a[0].length;
    }

    const implicit = IMPLICIT_CLOSE[tag];
    if (implicit) {
      const k = findOpen(implicit);
      if (k > 0) closeTo(k, lt, lt);
    }
    if (CLOSES_P.has(tag)) {
      const k = findOpen(["p"]);
      if (k > 0) closeTo(k, lt, lt);
    }

    const el: HElement = { type: "element", tag, attrs, children: [], start: lt, innerStart: j, innerEnd: j, end: j };
    top().children.push(el);

    if (VOID_TAGS.has(tag) || selfClosing) {
      i = textStart = j;
      continue;
    }
    if (RAW_TEXT_TAGS.has(tag)) {
      const closeAt = html.toLowerCase().indexOf(`</${tag}`, j);
      const innerEnd = closeAt === -1 ? html.length : closeAt;
      if (innerEnd > j) el.children.push({ type: "text", text: html.slice(j, innerEnd), start: j, end: innerEnd });
      const gt = closeAt === -1 ? -1 : html.indexOf(">", closeAt);
      el.innerEnd = innerEnd;
      el.end = gt === -1 ? html.length : gt + 1;
      i = textStart = el.end;
      continue;
    }
    stack.push(el);
    i = textStart = j;
  }
  flushText(html.length);
  if (stack.length > 1) closeTo(1, html.length, html.length);
  return root.children;
}

/** Prints nodes back to HTML. Comments are dropped unless `keepComments` is set. */
export function renderHtml(nodes: HNode[], keepComments = false): string {
  let out = "";
  for (const node of nodes) {
    if (node.type === "text") out += escapeText(node.text);
    else if (node.type === "comment") out += keepComments ? `<!--${node.text}-->` : "";
    else out += renderElement(node, keepComments);
  }
  return out;
}

function renderElement(el: HElement, keepComments: boolean): string {
  const attrs = Object.entries(el.attrs)
    .map(([k, v]) => (v === "" && !k.startsWith("data-") && k !== "alt" ? ` ${k}` : ` ${k}="${escapeAttr(v)}"`))
    .join("");
  if (VOID_TAGS.has(el.tag)) return `<${el.tag}${attrs}>`;
  const inner = RAW_TEXT_TAGS.has(el.tag)
    ? el.children.map((c) => (c.type === "text" ? c.text : "")).join("")
    : renderHtml(el.children, keepComments);
  return `<${el.tag}${attrs}>${inner}</${el.tag}>`;
}

/** Parses an inline `style` attribute into lower-cased property → value. */
export function parseStyle(style: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!style) return out;
  for (const part of style.split(";")) {
    const colon = part.indexOf(":");
    if (colon === -1) continue;
    const prop = part.slice(0, colon).trim().toLowerCase();
    const value = part.slice(colon + 1).trim();
    if (prop && value) out[prop] = value;
  }
  return out;
}

export function stringifyStyle(style: Record<string, string | undefined | null>): string {
  return Object.entries(style)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${k}:${v}`)
    .join(";");
}

/** Text content of nodes (block boundaries are not turned into newlines; see htmlToPlainText). */
export function textContent(nodes: HNode[]): string {
  return nodes.map((n) => (n.type === "text" ? n.text : n.type === "element" ? textContent(n.children) : "")).join("");
}

const BLOCK_TAGS = new Set([
  "address", "article", "aside", "blockquote", "div", "dl", "dt", "dd", "fieldset", "figure", "footer", "form",
  "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr", "li", "main", "nav", "ol", "p", "pre", "section", "table",
  "tr", "ul", "caption",
]);
const SKIP_TEXT_TAGS = new Set(["script", "style", "head", "title", "noscript", "template", "xml"]);

/**
 * Plain-text rendering of an HTML fragment for the text/plain alternative and previews:
 * blocks become lines, list items get markers, blockquotes are prefixed with "> ",
 * links whose text differs from the address get it in angle brackets.
 */
export function htmlToPlainText(html: string): string {
  return finishPlainText(nodesToText(parseHtml(html), false));
}

export function finishPlainText(text: string): string {
  return text
    .replace(/\u00a0/g, " ")
    .split("\n")
    // "-- " (with its space) is the standard signature separator.
    .map((line) => (line === "-- " ? line : line.trimEnd()))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function nodesToText(nodes: HNode[], pre: boolean): string {
  let out = "";
  for (const node of nodes) {
    if (node.type === "comment") continue;
    if (node.type === "text") {
      out += pre ? node.text : node.text.replace(/[ \t\r\n\f]+/g, " ");
      continue;
    }
    const tag = node.tag;
    if (SKIP_TEXT_TAGS.has(tag)) continue;
    if (tag === "br") {
      out += "\n";
      continue;
    }
    if (tag === "hr") {
      out += "\n----------\n";
      continue;
    }
    if (tag === "img") {
      const alt = node.attrs.alt?.trim();
      if (alt) out += `[${alt}]`;
      continue;
    }
    if (tag === "a") {
      const inner = nodesToText(node.children, pre);
      const href = node.attrs.href || "";
      const shown = inner.trim();
      const bare = href.replace(/^mailto:/i, "");
      out += href && shown && shown !== href && shown !== bare && !/^(#|javascript:)/i.test(href) ? `${inner} <${bare}>` : inner;
      continue;
    }
    if (tag === "blockquote") {
      const inner = finishPlainText(nodesToText(node.children, pre));
      out += "\n" + inner.split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n") + "\n";
      continue;
    }
    if (tag === "ul" || tag === "ol") {
      let n = Number(node.attrs.start) || 1;
      const items = node.children.filter((c): c is HElement => c.type === "element" && c.tag === "li");
      out += "\n";
      for (const li of items) {
        const checked = li.attrs["data-checked"];
        const marker = checked !== undefined ? (checked === "true" ? "[x] " : "[ ] ") : tag === "ol" ? `${n++}. ` : "- ";
        const body = finishPlainText(nodesToText(li.children, pre)).replace(/^[☐☑]\s?/, "");
        out += marker + body.split("\n").join("\n   ") + "\n";
      }
      continue;
    }
    if (tag === "td" || tag === "th") {
      out += finishPlainText(nodesToText(node.children, pre)) + "\t";
      continue;
    }
    const inner = nodesToText(node.children, pre || tag === "pre");
    if (tag === "tr") out += inner.replace(/\t$/, "") + "\n";
    else if (BLOCK_TAGS.has(tag)) out += `\n${inner}\n`;
    else out += inner;
  }
  return out;
}
