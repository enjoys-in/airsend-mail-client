import assert from "node:assert/strict";
import type { JSONContent } from "@tiptap/core";
import { collectInlineImages, docToPlainText, fontStack, isDocEmpty, RAW_BLOCK_NODE, serializeEmailHtml } from "./email-serializer";
import { htmlToPlainText, parseHtml } from "./html-tree";
import { isImageSignature, signatureHtml, splitMailHtml } from "./mail-content";

const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });
const p = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", content });
const t = (text: string, marks?: JSONContent["marks"]): JSONContent => ({ type: "text", text, ...(marks ? { marks } : {}) });
const body = (html: string) => {
  const m = /^<div data-airsend-body="1" style="[^"]*">([\s\S]*)<\/div>$/.exec(html);
  assert.ok(m, `not wrapped: ${html}`);
  return m[1];
};

// wrapper carries the default font; no class attributes anywhere
const wrapped = serializeEmailHtml(doc(p(t("Hi"))), { fontFamily: "Inter", fontSize: "14px" });
assert.ok(wrapped.startsWith(`<div data-airsend-body="1" style="font-family:Inter, &#39;Segoe UI&#39;`) || wrapped.includes("font-family:Inter"));
assert.ok(wrapped.includes("font-size:14px"));
assert.equal(body(wrapped), `<p style="margin:0;">Hi</p>`);
assert.equal(fontStack("Times New Roman"), "'Times New Roman', Times, serif");
assert.equal(fontStack("Calibri"), "Calibri, Carlito, 'Segoe UI', Arial, sans-serif", "Outlook's default, with a fallback");
assert.equal(fontStack("My Font"), "'My Font', sans-serif");
assert.equal(fontStack(`x"><script>`), "xscript, sans-serif");

// marks: inline formatting tags, styles inline, link outermost and safe
const marked = body(
  serializeEmailHtml(
    doc(
      p(
        t("b", [{ type: "bold" }, { type: "italic" }]),
        t("c", [{ type: "textStyle", attrs: { color: "#ff0000", fontSize: "18px", fontFamily: "Georgia" } }]),
        t("h", [{ type: "highlight", attrs: { color: "#fde68a" } }]),
        t("l", [{ type: "link", attrs: { href: "https://x.y" } }, { type: "underline" }]),
        t("bad", [{ type: "link", attrs: { href: "javascript:alert(1)" } }]),
        t("ai", [{ type: "aiDraft" }]),
        t("x", [{ type: "textStyle", attrs: { color: "red;background:url(evil)" } }])
      )
    )
  )
);
assert.equal(
  marked,
  `<p style="margin:0;"><em><strong>b</strong></em>` +
    `<span style="color:#ff0000;font-family:Georgia, &#39;Times New Roman&#39;, serif;font-size:18px">c</span>`.replace(/&#39;/g, "'") +
    `<mark data-color="#fde68a" style="background-color:#fde68a;color:inherit;">h</mark>` +
    `<a href="https://x.y" target="_blank" rel="noopener noreferrer" style="color:#1a73e8;text-decoration:underline;"><u>l</u></a>` +
    `bad` +
    `ai` +
    `x</p>`
);
assert.ok(!/class=/.test(marked));

// empty paragraphs stay visible blank lines, alignment is inline
assert.equal(body(serializeEmailHtml(doc({ type: "paragraph" }))), `<p style="margin:0;"><br></p>`);
assert.equal(body(serializeEmailHtml(doc({ type: "paragraph", attrs: { textAlign: "center" }, content: [t("c")] }))), `<p style="margin:0;text-align:center;">c</p>`);

// lists, checklists (glyph for clients without list styles + data attributes to reopen), quotes, code
const lists = body(
  serializeEmailHtml(
    doc(
      { type: "bulletList", content: [{ type: "listItem", content: [p(t("one"))] }] },
      { type: "orderedList", attrs: { start: 3 }, content: [{ type: "listItem", content: [p(t("three"))] }] },
      {
        type: "taskList",
        content: [
          { type: "taskItem", attrs: { checked: true }, content: [p(t("done"))] },
          { type: "taskItem", attrs: { checked: false }, content: [p(t("todo"))] },
        ],
      },
      { type: "blockquote", content: [p(t("q"))] },
      { type: "codeBlock", attrs: { language: "ts" }, content: [t("const a = 1 < 2;")] },
      { type: "horizontalRule" }
    )
  )
);
assert.ok(lists.includes(`<ul style="margin:0 0 0 0;padding-left:24px;"><li style="margin:0;"><p style="margin:0;">one</p></li></ul>`));
assert.ok(lists.includes(`<ol start="3" style=`));
assert.ok(lists.includes(`<li data-type="taskItem" data-checked="true" style="margin:0;list-style:none;color:#6b7280;"><p style="margin:0;"><span data-airsend-checkbox="1"`));
assert.ok(lists.includes(`☑</span>&nbsp;done</p>`));
assert.ok(lists.includes(`☐</span>&nbsp;todo</p>`));
assert.ok(lists.includes(`<blockquote style="margin:0 0 0 4px;padding:0 0 0 12px;border-left:3px solid #d0d7de;color:#57606a;">`));
assert.ok(lists.includes(`<pre style="`) && lists.includes(`<code class="language-ts">const a = 1 &lt; 2;</code></pre>`));
assert.ok(lists.includes(`<hr style="border:0;border-top:1px solid #d0d7de;margin:16px 0;height:0;">`));

// images: capped width, width attribute for Outlook, unsafe or not-yet-uploaded sources dropped
const imgs = body(
  serializeEmailHtml(
    doc(
      p(
        { type: "image", attrs: { src: "https://a.b/c.png", alt: "Logo \"x\"", width: 240.4, height: 100 } },
        { type: "image", attrs: { src: "blob:http://localhost/123", alt: "uploading" } },
        { type: "image", attrs: { src: "javascript:alert(1)" } }
      )
    )
  )
);
assert.equal(
  imgs,
  `<p style="margin:0;"><img src="https://a.b/c.png" alt="Logo &quot;x&quot;" width="240" height="100" style="max-width:100%;height:auto;border:0;outline:none;text-decoration:none;width:240px;display:inline-block;"></p>`
);

// uploaded inline images: sent as cid: parts, kept as preview addresses (with their file id) elsewhere
{
  const A = "0f8fad5b-d9cb-469f-a165-70867728950e";
  const B = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
  const preview = (id: string) => `https://api.example/api/v1/attachment/preview/${id}`;
  const d = doc(
    p(
      { type: "image", attrs: { src: preview(A), alt: "a", fileId: A.toUpperCase() } },
      { type: "image", attrs: { src: preview(B), alt: "b", fileId: B } },
      { type: "image", attrs: { src: preview(A), alt: "a again", fileId: A } },
      { type: "image", attrs: { src: "https://cdn.x/logo.png", alt: "web" } },
      { type: "image", attrs: { src: "blob:http://x/1", alt: "uploading", fileId: "not-a-uuid" } }
    )
  );
  const { parts, map } = collectInlineImages(d);
  // one part per uploaded file, in document order, ids normalised
  assert.deepEqual(parts, [
    { file_id: A, cid: `img-1.${A.slice(0, 8)}@airsend` },
    { file_id: B, cid: `img-2.${B.slice(0, 8)}@airsend` },
  ]);
  const sent = body(serializeEmailHtml(d, { inlineImages: map }));
  assert.equal((sent.match(new RegExp(`src="cid:img-1\\.${A.slice(0, 8)}@airsend"`, "g")) ?? []).length, 2);
  assert.ok(sent.includes(`src="cid:img-2.${B.slice(0, 8)}@airsend"`));
  assert.ok(sent.includes(`src="https://cdn.x/logo.png"`));
  // nothing of the app's authenticated address or the file id reaches the recipient
  assert.ok(!sent.includes("/attachment/preview/") && !sent.includes("data-file-id"));
  assert.ok(!sent.includes("blob:"));
  // drafts / the local Sent copy: preview addresses stay, with the file id to reopen
  const draft = body(serializeEmailHtml(d));
  assert.ok(draft.includes(`src="${preview(A)}" alt="a" data-file-id="${A}"`));
  assert.ok(!draft.includes("cid:"));
  assert.deepEqual(collectInlineImages(doc(p(t("no images")))).parts, []);
}

// tables are real tables with inline borders
const table = body(
  serializeEmailHtml(
    doc({
      type: "table",
      content: [
        { type: "tableRow", content: [{ type: "tableHeader", attrs: { colspan: 2, colwidth: [100, 50] }, content: [p(t("H"))] }] },
        { type: "tableRow", content: [{ type: "tableCell", content: [p(t("a"))] }, { type: "tableCell", content: [p()] }] },
      ],
    })
  )
);
assert.ok(table.startsWith(`<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;`));
assert.ok(table.includes(`<th colspan="2" width="150" style="border:1px solid #d0d7de;`));
assert.ok(table.includes(`<td style="border:1px solid #d0d7de;padding:6px 10px;vertical-align:top;text-align:left;"><p style="margin:0;"><br></p></td>`));

// mentions and emoji
const misc = body(
  serializeEmailHtml(doc(p({ type: "mention", attrs: { id: "a@b.co", label: "Ann <A>" } }, { type: "emoji", attrs: { name: "smile" } }, { type: "emoji", attrs: { name: "nope" } })), {
    resolveEmoji: (n) => (n === "smile" ? "😄" : undefined),
  })
);
assert.equal(misc, `<p style="margin:0;"><span data-type="mention" data-id="a@b.co" data-label="Ann &lt;A&gt;" style="color:#1a73e8;font-weight:600;">@Ann &lt;A&gt;</span>😄:nope:</p>`);

// quote and signature pass through byte for byte inside marker divs, and split back out
const quoteHtml = `<div style="border-left:2px solid #ccc; padding-left:12px; margin-left:4px; color:#666;">\n<p>On Mon, Bob wrote:</p>\n<table class="orig"><tr><td>keep <b>me</b>&nbsp;exactly</td></tr></table>\n</div>`;
const sigHtml = `<p>-- <br><b>Ann</b> | <a href="https://ann.dev">ann.dev</a></p>`;
const full = serializeEmailHtml(
  doc(
    p(t("Thanks!", [{ type: "bold" }])),
    { type: "taskList", content: [{ type: "taskItem", attrs: { checked: true }, content: [p(t("done"))] }] },
    { type: RAW_BLOCK_NODE, attrs: { kind: "signature", html: sigHtml } },
    { type: RAW_BLOCK_NODE, attrs: { kind: "quote", html: quoteHtml } }
  )
);
assert.ok(full.includes(`<div data-airsend-quote="1">${quoteHtml}</div>`));
assert.ok(full.includes(`<div data-airsend-signature="1">${sigHtml}</div>`));
const split = splitMailHtml(full);
assert.equal(split.quote, quoteHtml);
assert.equal(split.signature, sigHtml);
assert.ok(split.body.startsWith(`<p style="margin:0;"><strong>Thanks!</strong></p>`));
// the checkbox glyph does not come back as text
assert.ok(!split.body.includes("☑"));
assert.ok(split.body.includes(`<li data-type="taskItem" data-checked="true"`));

// legacy reply bodies (no marker) still split: everything from the quote on is the original
const legacy = `<br/><br/>\n<div style="border-left:2px solid #ccc; padding-left:12px; margin-left:4px; color:#666;">\n<p>On x wrote:</p>\nhello\n</div>`;
const legacySplit = splitMailHtml(legacy);
assert.equal(legacySplit.quote, legacy.slice(legacy.indexOf("<div")));
assert.equal(legacySplit.body, "<br/><br/>\n");
assert.equal(legacySplit.signature, null);
// gmail-style quotes and plain bodies
assert.equal(splitMailHtml(`<p>hi</p><div class="gmail_quote">On … wrote<blockquote>x</blockquote></div>`).quote, `<div class="gmail_quote">On … wrote<blockquote>x</blockquote></div>`);
assert.deepEqual(splitMailHtml(`<p>just text</p>`), { body: "<p>just text</p>", quote: null, signature: null });

// plain text alternative
const plain = docToPlainText(
  doc(
    { type: "heading", attrs: { level: 1 }, content: [t("Hello")] },
    p(t("see "), t("docs", [{ type: "link", attrs: { href: "https://d.x" } }]), { type: "hardBreak" }, t("line2")),
    { type: "bulletList", content: [{ type: "listItem", content: [p(t("a"))] }, { type: "listItem", content: [p(t("b"))] }] },
    { type: "orderedList", content: [{ type: "listItem", content: [p(t("first"))] }] },
    { type: "taskList", content: [{ type: "taskItem", attrs: { checked: true }, content: [p(t("did"))] }] },
    { type: "blockquote", content: [p(t("quoted"))] },
    { type: RAW_BLOCK_NODE, attrs: { kind: "signature", html: "<p>Ann<br>CEO</p>" } },
    { type: RAW_BLOCK_NODE, attrs: { kind: "quote", html: "<p>On x wrote:</p><p>old</p>" } }
  )
);
assert.equal(plain, "Hello\nsee docs <https://d.x>\nline2\n- a\n- b\n1. first\n[x] did\n> quoted\n\n-- \nAnn\nCEO\n\n> On x wrote:\n>\n> old");

// html → text for the quote / legacy bodies
assert.equal(htmlToPlainText(`<p>a&amp;b</p><ul><li>x</li></ul><a href="mailto:z@z.z">z@z.z</a><script>no</script>`), "a&b\n\n- x\nz@z.z");

// emptiness ignores quote and signature
assert.equal(isDocEmpty(doc(p(), { type: RAW_BLOCK_NODE, attrs: { kind: "quote", html: "<p>x</p>" } })), true);
assert.equal(isDocEmpty(doc(p(t(" ")), p(t("x")))), false);

// the parser keeps exact offsets
const src = `<div a='1'>x<br/>y</div>`;
const [div] = parseHtml(src);
assert.ok(div.type === "element");
assert.equal(src.slice(div.innerStart, div.innerEnd), "x<br/>y");

// a drawn / uploaded signature (a bare data: URL) is an image, not text
const png = "data:image/png;base64,iVBORw0KGgo=";
assert.equal(signatureHtml(png), `<img src="${png}" alt="Signature" style="max-width:100%;max-height:96px;">`);
assert.equal(signatureHtml(signatureHtml(png)), signatureHtml(png), "already an image: unchanged");
assert.equal(signatureHtml("<b>Me</b>"), "<b>Me</b>");
for (const text of ["", null, undefined, "Me", `${png}"><script>alert(1)</script>`]) assert.equal(isImageSignature(text), false);

// Writing direction (composing.text_direction): rtl marks the body, ltr adds nothing
const hello: JSONContent = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "hi" }] }] };
assert.ok(serializeEmailHtml(hello, { direction: "rtl" }).includes(' dir="rtl"'));
assert.ok(!serializeEmailHtml(hello, { direction: "ltr" }).includes("dir="));
assert.ok(!serializeEmailHtml(hello).includes("dir="));

console.log("email-serializer: ok");
