import assert from "node:assert/strict";
import { attachmentKind, needsPdfFallback, viewerMimeType } from "./attachment-kind";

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

// needsPdfFallback: no built-in PDF viewer, or Android (its WebView shows a PDF frame blank)
const desktopChrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
const androidChrome = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36";
const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
assert.equal(needsPdfFallback({ pdfViewerEnabled: true, userAgent: desktopChrome }), false);
assert.equal(needsPdfFallback({ pdfViewerEnabled: false, userAgent: androidChrome }), true);
assert.equal(needsPdfFallback({ pdfViewerEnabled: true, userAgent: androidChrome }), true, "an Android WebView can claim a viewer it lacks");
assert.equal(needsPdfFallback({ userAgent: iphone }), false);
assert.equal(needsPdfFallback({ pdfViewerEnabled: false, userAgent: desktopChrome }), true, "a desktop with its PDF viewer turned off");
assert.equal(needsPdfFallback(null), false);

console.log("attachment-kind.test: ok");
