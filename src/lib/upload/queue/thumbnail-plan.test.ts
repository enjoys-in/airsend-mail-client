// Run: node_modules/.bin/jiti src/lib/upload/queue/thumbnail-plan.test.ts
import assert from "node:assert/strict";
import { encodeSteps, fitSize, MAX_IMAGE_BYTES, S3_THUMB, seekTime, TELEGRAM_THUMB, thumbKind, thumbWorthIt, uploadType } from "./thumbnail-plan";

// which files: by type, then by extension when the type says nothing
assert.equal(thumbKind("image/jpeg"), "image");
assert.equal(thumbKind("IMAGE/PNG; charset=binary"), "image");
assert.equal(thumbKind("video/mp4"), "video");
assert.equal(thumbKind("video/quicktime"), "video");
assert.equal(thumbKind("image/svg+xml", "logo.svg"), null, "SVG is a document, not drawn");
assert.equal(thumbKind("image/heic", "a.heic"), null, "most browsers can't decode HEIC");
assert.equal(thumbKind("application/pdf", "a.pdf"), null);
assert.equal(thumbKind("", "Holiday.JPG"), "image");
assert.equal(thumbKind("application/octet-stream", "clip.mov"), "video");
assert.equal(thumbKind("text/plain", "notes.png"), null, "a stated type wins over the name");
assert.equal(thumbKind(undefined, "noext"), null);

// worth it: images up to 50 MB, videos any size (only a frame is read), never empty files
assert.equal(thumbWorthIt("image", 1), true);
assert.equal(thumbWorthIt("image", MAX_IMAGE_BYTES + 1), false);
assert.equal(thumbWorthIt("video", 5 * 1024 ** 3), true);
assert.equal(thumbWorthIt("image", 0), false);
assert.equal(thumbWorthIt(null, 10), false);

// sizes: fit the longest side, never enlarge
assert.deepEqual(fitSize(4000, 3000, 512), { width: 512, height: 384 });
assert.deepEqual(fitSize(1080, 1920, 320), { width: 180, height: 320 });
assert.deepEqual(fitSize(200, 100, 512), { width: 200, height: 100 });
assert.deepEqual(fitSize(10000, 1, 512), { width: 512, height: 1 }, "at least one pixel");
assert.deepEqual(fitSize(0, 100, 512), { width: 0, height: 0 });

// encoder steps: quality first, then smaller, never below 64 px; first try is the full spec
const steps = encodeSteps(S3_THUMB.maxSide);
assert.deepEqual(steps[0], { side: 512, quality: 0.8 });
assert.equal(steps.length, 9);
assert.ok(steps.every((s, i) => i === 0 || s.side < steps[i - 1].side || s.quality < steps[i - 1].quality));
assert.equal(steps[steps.length - 1].side, 256);
assert.ok(encodeSteps(100).every(s => s.side >= 64));

// the specs the storages accept
assert.equal(S3_THUMB.maxBytes, 256 * 1024);
assert.deepEqual(TELEGRAM_THUMB, { maxSide: 320, maxBytes: 200 * 1024, types: ["image/jpeg"] });

// video frame time
assert.equal(seekTime(120), 1);
assert.equal(seekTime(4), 0.4);
assert.equal(seekTime(NaN), 0);
assert.equal(seekTime(Infinity), 0, "a live stream: the first frame");

assert.equal(uploadType("image/webp"), "image/webp");
assert.equal(uploadType("image/png"), "image/png");
assert.equal(uploadType("image/gif"), null);

console.log("thumbnail-plan.test: ok");
