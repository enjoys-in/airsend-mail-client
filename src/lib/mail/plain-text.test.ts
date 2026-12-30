import assert from "node:assert/strict";
import { plainTextToHtml } from "./plain-text";

const inner = (html: string) => html.replace(/^<div[^>]*>/, "").replace(/<\/div>$/, "");

// Empty: nothing
assert.equal(plainTextToHtml(""), "");
assert.equal(plainTextToHtml("   \n  "), "");
assert.equal(plainTextToHtml(undefined), "");

// Escaped, line breaks kept (pre-wrap), CRLF normalized
assert.equal(inner(plainTextToHtml("Hey Mulayam\r\n\r\nHope you have <a great> day & more")), "Hey Mulayam\n\nHope you have &lt;a great&gt; day &amp; more");
assert.ok(plainTextToHtml("x").startsWith('<div style="white-space:pre-wrap'));

// Links and addresses; trailing punctuation outside the link
assert.equal(
  inner(plainTextToHtml("See https://example.com/a?b=1&c=2. Or www.site.io, or mail me@x.com!")),
  'See <a href="https://example.com/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">https://example.com/a?b=1&amp;c=2</a>. ' +
    'Or <a href="https://www.site.io" target="_blank" rel="noopener noreferrer">www.site.io</a>, ' +
    'or mail <a href="mailto:me@x.com" target="_blank" rel="noopener noreferrer">me@x.com</a>!',
);

// No markup gets through, not even in a link
assert.ok(!plainTextToHtml('<script>alert(1)</script> https://a.io/"onmouseover=x').includes("<script>"));
assert.ok(!plainTextToHtml('https://a.io/"onmouseover=x').includes('"onmouseover'));

// Quoted lines become one quote block
const quoted = inner(plainTextToHtml("Thanks!\n> earlier line one\n> line two\nBye"));
assert.ok(quoted.startsWith("Thanks!<blockquote"));
assert.ok(quoted.includes(">earlier line one\nline two</blockquote>Bye"));

console.log("plain-text.test: ok");
