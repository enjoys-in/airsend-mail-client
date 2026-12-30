import assert from "node:assert/strict";
import { attachmentKind, viewerMimeType } from "./attachment-kind";

// By MIME type
assert.equal(attachmentKind("image/png", "x.bin"), "image");
assert.equal(attachmentKind("IMAGE/JPEG; name=a.jpg", "a.jpg"), "image");
assert.equal(attachmentKind("application/pdf", "report"), "pdf");
assert.equal(attachmentKind("text/plain; charset=utf-8", "notes"), "text");
assert.equal(attachmentKind("text/csv", "data.csv"), "text");

// A type that says nothing: the extension decides
assert.equal(attachmentKind("application/octet-stream", "scan.PDF"), "pdf");
assert.equal(attachmentKind("", "photo.webp"), "image");
assert.equal(attachmentKind(undefined, "readme.txt"), "text");

// Not opened in the viewer: downloaded
assert.equal(attachmentKind("text/html", "page.html"), null, "HTML is never shown: it would run");
assert.equal(attachmentKind("application/zip", "files.zip"), null);
assert.equal(attachmentKind("application/msword", "letter.pdf"), null, "a real type wins over the extension");
assert.equal(attachmentKind("application/octet-stream", "setup.exe"), null);

// The bytes are always given a type the browser shows, never one it runs
assert.equal(viewerMimeType("pdf", "text/html"), "application/pdf");
assert.equal(viewerMimeType("text", "text/html"), "text/plain");
assert.equal(viewerMimeType("image", "image/png"), "image/png");
assert.equal(viewerMimeType("image", "application/octet-stream"), "image/*");

console.log("attachment-kind.test: ok");
