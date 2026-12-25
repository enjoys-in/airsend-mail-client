// ============================================================================
// Thumbnails made in the browser: the pure rules (which files get one, at what size, how the encoder steps down to fit
// the byte cap). The drawing itself is in thumbnail-maker.ts.
//
// - S3 stores no thumbnails of its own: once an image or video upload completes, the browser makes a small WebP (or JPEG
//   where the browser can't encode WebP) and PUTs it to a presigned URL the files service hands out.
// - Telegram (MTProto accounts) attaches a JPEG thumbnail to the document when it is sent, so the browser uploads one
//   before the first chunk (the session answer says `acceptsThumbnail`).
// - Google Drive makes its own; Bot-API-only Telegram accounts can't have any.
// Everything here is best effort: a thumbnail never holds up or fails an upload.
// ============================================================================

export type ThumbKind = "image" | "video";

export interface ThumbSpec {
  /** Longest side, in pixels. */
  maxSide: number;
  /** Largest encoded size accepted by the storage. */
  maxBytes: number;
  /** Preferred encoding, then the fallback a browser without it gets. */
  types: readonly ("image/webp" | "image/jpeg")[];
}

/** S3: what POST /api/files/thumbnail/upload-url accepts (256 KB; WebP, JPEG or PNG). */
export const S3_THUMB: ThumbSpec = { maxSide: 512, maxBytes: 256 * 1024, types: ["image/webp", "image/jpeg"] };
/** Telegram's document thumbnails: JPEG, at most 320 px and 200 KB. */
export const TELEGRAM_THUMB: ThumbSpec = { maxSide: 320, maxBytes: 200 * 1024, types: ["image/jpeg"] };

/** Images larger than this are not decoded for a thumbnail (memory); videos only load their metadata and one frame. */
export const MAX_IMAGE_BYTES = 50 * 1024 * 1024;

/** Image types every browser decodes (no SVG: it is a document; no HEIC/TIFF: most browsers can't). */
const IMAGE_TYPES = new Set(["image/jpeg", "image/jpg", "image/pjpeg", "image/png", "image/webp", "image/gif", "image/bmp", "image/avif"]);
const IMAGE_EXTS = new Set(["jpg", "jpeg", "jpe", "png", "webp", "gif", "bmp", "avif"]);
const VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime", "video/ogg", "video/x-m4v"]);
const VIDEO_EXTS = new Set(["mp4", "m4v", "webm", "mov", "ogv"]);

const extOf = (name: string) => {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(i + 1).toLowerCase() : "";
};

/** Whether the browser can make a thumbnail of this file, and how; null when it can't. */
export function thumbKind(mimeType: string | null | undefined, name = ""): ThumbKind | null {
  const mime = (mimeType ?? "").toLowerCase().split(";")[0].trim();
  if (IMAGE_TYPES.has(mime)) return "image";
  if (VIDEO_TYPES.has(mime)) return "video";
  if (mime && mime !== "application/octet-stream") return null;
  const ext = extOf(name);
  if (IMAGE_EXTS.has(ext)) return "image";
  if (VIDEO_EXTS.has(ext)) return "video";
  return null;
}

/** Whether a file of this kind and size is worth decoding for a thumbnail. */
export function thumbWorthIt(kind: ThumbKind | null, size: number): kind is ThumbKind {
  if (!kind || !(size > 0)) return false;
  return kind === "video" || size <= MAX_IMAGE_BYTES;
}

/** The thumbnail's size: the source scaled to fit `maxSide`, never enlarged, at least 1×1. */
export function fitSize(width: number, height: number, maxSide: number): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export interface EncodeStep {
  /** Longest side for this try. */
  side: number;
  quality: number;
}

/** What the encoder tries, in order, until the result fits the byte cap: lower quality first, then smaller. */
export function encodeSteps(maxSide: number): EncodeStep[] {
  const steps: EncodeStep[] = [];
  for (const scale of [1, 0.75, 0.5]) {
    const side = Math.max(64, Math.round(maxSide * scale));
    for (const quality of [0.8, 0.65, 0.5]) steps.push({ side, quality });
  }
  return steps;
}

/** Where to take a video's frame: about a second in (past a black first frame), at most 10% into a short clip. */
export function seekTime(duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  return Math.min(1, duration * 0.1);
}

/** The S3 thumbnail upload's mime type from what the encoder produced (null: not one S3 takes). */
export function uploadType(blobType: string): "image/webp" | "image/jpeg" | "image/png" | null {
  return blobType === "image/webp" || blobType === "image/jpeg" || blobType === "image/png" ? blobType : null;
}
