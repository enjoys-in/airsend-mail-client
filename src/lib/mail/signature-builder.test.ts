import assert from "node:assert/strict";
import {
  buildSignatureHtml,
  buildSignatureText,
  emptySignatureBuilder,
  photoSrc,
  SIGNATURE_LAYOUTS,
  webUrl,
} from "./signature-builder";

// Web addresses: scheme added, only http(s) kept
assert.equal(webUrl("example.com"), "https://example.com");
assert.equal(webUrl("https://example.com/a"), "https://example.com/a");
assert.equal(webUrl("javascript:alert(1)"), null);
assert.equal(webUrl("not a url"), null);
assert.equal(webUrl("localhost"), null);
assert.equal(webUrl(""), null);

// Photo: https address or uploaded raster image only
assert.equal(photoSrc("https://cdn.example.com/me.jpg"), "https://cdn.example.com/me.jpg");
assert.equal(photoSrc("http://cdn.example.com/me.jpg"), null, "insecure image refused");
assert.equal(photoSrc("data:image/png;base64,iVBORw0KGgo="), "data:image/png;base64,iVBORw0KGgo=");
assert.equal(photoSrc("data:image/svg+xml;base64,PHN2Zz4="), null, "SVG refused");

// Nothing filled in: no signature
assert.equal(buildSignatureHtml(emptySignatureBuilder()), "");

const filled = emptySignatureBuilder({
  name: "Jo <b>Lee</b>",
  title: "Engineer",
  company: "Acme & Co",
  email: "jo@example.com",
  phone: "+1 (555) 010-2000",
  website: "acme.example",
  photo: "https://cdn.example.com/jo.png",
  socials: { linkedin: "linkedin.com/in/jo", x: "javascript:alert(1)" },
  ctaLabel: "Book a call",
  ctaUrl: "cal.example/jo",
  disclaimer: "Confidential.",
});

for (const { id } of SIGNATURE_LAYOUTS) {
  const html = buildSignatureHtml({ ...filled, layout: id });
  assert.ok(html.includes("Jo &lt;b&gt;Lee&lt;/b&gt;"), `${id}: name escaped`);
  assert.ok(html.includes("Acme &amp; Co"), `${id}: company escaped`);
  assert.ok(html.includes('href="mailto:jo@example.com"'), `${id}: email link`);
  assert.ok(html.includes('href="tel:+15550102000"'), `${id}: phone link`);
  assert.ok(html.includes('href="https://linkedin.com/in/jo"'), `${id}: social link`);
  assert.ok(!html.includes("javascript:"), `${id}: unsafe link dropped`);
  assert.ok(html.includes("Book a call"), `${id}: call to action`);
  assert.ok(html.includes("Confidential."), `${id}: disclaimer`);
  assert.ok(!/<script|onerror|onclick/i.test(html), `${id}: no script`);
  if (id === "compact") assert.ok(!html.includes("<img"), "compact: text only");
  else assert.ok(html.includes('src="https://cdn.example.com/jo.png"'), `${id}: photo`);
}

// Accent: only a hex color reaches the style
const badAccent = buildSignatureHtml({ ...filled, accent: "red;background:url(x)" });
assert.ok(!badAccent.includes("url(x)"));

// Plain text version
assert.equal(
  buildSignatureText(filled),
  [
    "Jo <b>Lee</b>",
    "Engineer | Acme & Co",
    "+1 (555) 010-2000 | jo@example.com | acme.example",
    "LinkedIn: linkedin.com/in/jo",
    "Book a call: https://cal.example/jo",
    "Confidential.",
  ].join("\n"),
);

console.log("signature-builder: ok");
