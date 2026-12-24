import assert from "node:assert/strict";
import { sanitizePastedHtml } from "./paste-sanitizer";

const clean = (html: string) => sanitizePastedHtml(html);

// scripts, styles, comments, event handlers, classes and ids never survive
assert.equal(
  clean(`<p class="x" id="y" onclick="alert(1)">Hi<script>alert(1)</script><style>p{color:red}</style><!-- note --></p>`),
  "<p>Hi</p>"
);
assert.equal(clean(`<img src="x" onerror="alert(1)">`), "");
assert.equal(clean(`<a href="javascript:alert(1)">click</a>`), "click");
assert.equal(clean(`<a href="https://example.com" target="_blank" class="btn">site</a>`), `<a href="https://example.com">site</a>`);
assert.equal(clean(`<a href="mailto:a@b.com">mail</a>`), `<a href="mailto:a@b.com">mail</a>`);
assert.equal(clean(`<iframe src="https://evil"></iframe><p>ok</p>`), "<p>ok</p>");
assert.equal(clean(`<form><input value="x"><button>go</button></form><p>after</p>`), "<p>after</p>");

// basic formatting is kept, b/i become strong/em
assert.equal(clean(`<p><b>bold</b> <i>it</i> <u>u</u> <strike>s</strike></p>`), "<p><strong>bold</strong> <em>it</em> <u>u</u> <s>s</s></p>");
assert.equal(clean(`<h2 style="margin:0;font-size:30px">Title</h2>`), "<h2>Title</h2>");
assert.equal(clean(`<ul><li>a</li><li>b</li></ul>`), "<ul><li>a</li><li>b</li></ul>");
assert.equal(clean(`<ol start="3" type="a"><li>c</li></ol>`), `<ol start="3" type="a"><li>c</li></ol>`);
assert.equal(clean(`<table class="t"><tr><td colspan="2" style="width:50px">x</td></tr></table>`), `<table><tr><td colspan="2">x</td></tr></table>`);
assert.equal(clean(`<p style="text-align:center;margin:4px">mid</p>`), `<p style="text-align:center">mid</p>`);
assert.equal(clean(`<p style="text-align:left">left is the default</p>`), `<p>left is the default</p>`);

// Google Docs: the font-weight:normal <b> wrapper goes, styled spans become tags
assert.equal(
  clean(
    `<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1234"><p dir="ltr" style="line-height:1.38;margin-top:0pt;"><span style="font-size:11pt;font-family:Arial;color:#000000;font-weight:700;font-style:normal;">Bold</span><span style="font-size:11pt;font-family:Arial;color:#000000;font-weight:400;font-style:italic;"> italic</span><span style="color:#ff0000;text-decoration:underline;"> red</span></p></b>`
  ),
  `<p><strong>Bold</strong><em> italic</em><span style="color:#ff0000"><u> red</u></span></p>`
);

// Word: Office XML, mso styles, o:p and conditional comments go; list paragraphs become lists
const word = `<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><style>p.MsoNormal{margin:0}</style></head><body lang=EN-US>
<!--[if gte mso 9]><xml><o:OfficeDocumentSettings></o:OfficeDocumentSettings></xml><![endif]-->
<p class=MsoNormal style='mso-margin-top-alt:auto'><b><span style='font-family:"Calibri",sans-serif'>Hello</span></b><o:p></o:p></p>
<p class=MsoListParagraphCxSpFirst style='text-indent:-.25in;mso-list:l0 level1 lfo1'><span style='font-family:Symbol;mso-list:Ignore'>·<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp; </span></span>One<o:p></o:p></p>
<p class=MsoListParagraphCxSpLast style='text-indent:-.25in;mso-list:l0 level1 lfo1'><span style='font-family:Symbol;mso-list:Ignore'>·<span>&nbsp;</span></span>Two<o:p></o:p></p>
<p class=MsoListParagraphCxSpFirst style='mso-list:l1 level1 lfo2'><span style='mso-list:Ignore'>1.<span>&nbsp;</span></span>First<o:p></o:p></p>
</body></html>`;
const wordOut = clean(word).replace(/\s*\n\s*/g, "");
assert.equal(
  wordOut,
  "<p><strong>Hello</strong></p><ul><li><p>One</p></li><li><p>Two</p></li></ul><ol><li><p>First</p></li></ol>"
);

// web pages: layout wrappers become plain blocks, inline images with web addresses stay
assert.equal(
  clean(`<section class="hero"><article><p>Text <img src="https://cdn.x/a.png" alt="logo" width="120" data-src="z" loading="lazy"></p></article></section>`),
  `<div><div><p>Text <img src="https://cdn.x/a.png" alt="logo" width="120"></p></div></div>`
);
assert.equal(clean(`<p>local <img src="file:///C:/tmp/img.png" alt="pic"></p>`), "<p>local pic</p>");
assert.equal(clean(`<span style="background-color:#ffff00">hi</span>`), `<span style="background-color:#ffff00">hi</span>`);
assert.equal(clean(`<span style="background-color:transparent;color:black">plain</span>`), "plain");
assert.equal(clean(`<mark>m</mark>`), "<mark>m</mark>");

// text is escaped on the way out, entities survive
assert.equal(clean(`<p>a &lt; b &amp; c&nbsp;d</p>`), "<p>a &lt; b &amp; c&nbsp;d</p>");

// a whole document: only the body is used
assert.equal(clean(`<!DOCTYPE html><html><head><title>T</title></head><body><p>body</p></body></html>`), "<p>body</p>");

// ProseMirror's own clipboard (copy inside the editor) is left alone
const internal = `<p data-pm-slice="1 1 []">kept <span data-type="mention" data-id="a@b.c">@A</span></p>`;
assert.equal(clean(internal), internal);

console.log("paste-sanitizer: ok");
