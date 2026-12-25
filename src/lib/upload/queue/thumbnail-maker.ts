// ============================================================================
// Draws a thumbnail in the browser: an image is decoded (createImageBitmap), a video is loaded in a hidden <video>
// until one frame can be drawn; the frame is scaled and encoded step by step until it fits the storage's byte cap
// (thumbnail-plan.ts). Then, for S3, it is PUT straight to the bucket with the presigned URL the files service hands
// out (never stored, never cached). Every failure answers null / "failed": a thumbnail is never worth an error.
// ============================================================================

import type { Transport } from "./transport";
import { encodeSteps, fitSize, seekTime, uploadType, type ThumbKind, type ThumbSpec } from "./thumbnail-plan";

const VIDEO_TIMEOUT_MS = 15_000;

type Drawable = { source: CanvasImageSource; width: number; height: number; release: () => void };

async function imageSource(blob: Blob): Promise<Drawable> {
  const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" } as ImageBitmapOptions).catch(() => createImageBitmap(blob));
  return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
}

/** A frame of a video (a local File, or a URL that allows CORS), from a hidden, muted <video>. */
function videoSource(src: Blob | string, signal?: AbortSignal): Promise<Drawable> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const objectUrl = typeof src === "string" ? null : URL.createObjectURL(src);
    const cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      video.removeAttribute("src");
      video.load();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    const fail = (why: string) => {
      cleanup();
      reject(new Error(why));
    };
    const onAbort = () => fail("aborted");
    const timer = setTimeout(() => fail("timeout"), VIDEO_TIMEOUT_MS);
    signal?.addEventListener("abort", onAbort, { once: true });
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    if (typeof src === "string") video.crossOrigin = "anonymous";
    video.onerror = () => fail("video error");
    // Seeking (even to the very start) is what makes the browser decode a frame that can be drawn.
    video.onloadedmetadata = () => {
      video.currentTime = Math.max(seekTime(video.duration), 0.001);
    };
    video.onseeked = () => {
      if (!video.videoWidth || !video.videoHeight) return fail("no frame");
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      resolve({ source: video, width: video.videoWidth, height: video.videoHeight, release: cleanup });
    };
    video.src = objectUrl ?? (src as string);
  });
}

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;

function canvasOf(width: number, height: number): AnyCanvas {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(width, height);
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}

function encode(canvas: AnyCanvas, type: string, quality: number): Promise<Blob | null> {
  if ("convertToBlob" in canvas) return canvas.convertToBlob({ type, quality });
  return new Promise((resolve) => (canvas as HTMLCanvasElement).toBlob(resolve, type, quality));
}

/** Scales and encodes until it fits `spec` (a canvas the browser refuses to read, CORS, answers null). */
async function encodeToFit(d: Drawable, spec: ThumbSpec): Promise<Blob | null> {
  for (const step of encodeSteps(spec.maxSide)) {
    const { width, height } = fitSize(d.width, d.height, step.side);
    if (!width || !height) return null;
    const canvas = canvasOf(width, height);
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (!ctx) return null;
    // A white background for transparent images (JPEG has no alpha).
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(d.source, 0, 0, width, height);
    for (const type of spec.types) {
      const blob = await encode(canvas, type, step.quality);
      // A browser that can't encode `type` answers PNG: try the next type instead.
      if (blob && blob.type === type && blob.size > 0 && blob.size <= spec.maxBytes) return blob;
    }
  }
  return null;
}

/** A thumbnail of `src` (the local file, or a URL that allows CORS), or null when none could be made. */
export async function makeThumbnail(src: Blob | string, kind: ThumbKind, spec: ThumbSpec, signal?: AbortSignal): Promise<Blob | null> {
  if (typeof document === "undefined" || typeof createImageBitmap === "undefined") return null;
  let drawable: Drawable | null = null;
  try {
    if (kind === "image") {
      const blob = typeof src === "string" ? await (await fetch(src, { credentials: "omit", signal })).blob() : src;
      drawable = await imageSource(blob);
    } else {
      drawable = await videoSource(src, signal);
    }
    return await encodeToFit(drawable, spec);
  } catch {
    return null;
  } finally {
    drawable?.release();
  }
}

export type ThumbUploadOutcome = "ok" | "unsupported" | "failed";

/**
 * S3: asks the files service where to put the thumbnail (POST /api/files/thumbnail/upload-url), then PUTs it straight to
 * the bucket with exactly the signed headers. "unsupported": this storage makes its own (501).
 */
export async function uploadS3Thumbnail(opts: {
  transport: Transport;
  baseUrl: string;
  providerId: string;
  accountId: string;
  fileId: string;
  blob: Blob;
  signal?: AbortSignal;
}): Promise<ThumbUploadOutcome> {
  const mimeType = uploadType(opts.blob.type);
  if (!mimeType) return "failed";
  try {
    const res = await opts.transport({
      method: "POST",
      url: `${opts.baseUrl}/api/files/thumbnail/upload-url`,
      headers: { "Content-Type": "application/json", "X-Provider-Id": opts.providerId, "X-Account-Id": opts.accountId },
      body: JSON.stringify({ fileId: opts.fileId, bytes: opts.blob.size, mimeType }),
      credentials: true,
      signal: opts.signal,
    });
    if (res.status === 501 || res.status === 404 || res.status === 405) return res.status === 501 ? "unsupported" : "failed";
    if (res.status < 200 || res.status >= 300) return "failed";
    const target = JSON.parse(res.text) as { url?: string; method?: string; headers?: Record<string, string> };
    if (!target?.url) return "failed";
    const put = await opts.transport({
      method: "PUT",
      url: target.url,
      headers: target.headers ?? { "Content-Type": mimeType },
      body: opts.blob,
      credentials: false,
      signal: opts.signal,
    });
    return put.status >= 200 && put.status < 300 ? "ok" : "failed";
  } catch {
    return "failed";
  }
}

/** Tells the Files UI a file's thumbnail is there now (it forgets that it had none, and asks again). */
export const THUMBNAIL_READY_EVENT = "airsend:files-thumbnail-ready";

export function announceThumbnail(providerId: string, accountId: string, fileId: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(THUMBNAIL_READY_EVENT, { detail: { providerId, accountId, fileId } }));
}
