// ============================================================================
// Downloads from S3 storage come straight from the bucket: the files service answers `?as=url` with a short-lived
// presigned GET ({ url, direct: true }). Telegram and Google Drive answer { url: null, direct: false } and stream the
// file through the service as before. An older service ignores `as=url` and sends the file itself.
// The presigned URL is used at once and never stored or cached (the bytes may be, in the blob cache, by file id).
// ============================================================================

export type DirectAnswer =
  /** Fetch or open this presigned URL (no cookies). */
  | { kind: "direct"; url: string; name?: string; mimeType?: string }
  /** Ask the normal endpoint (without as=url): the service streams it. */
  | { kind: "stream" }
  /** An older service sent the file itself: this response is it. */
  | { kind: "bytes"; response: Response };

/** `path` with `as=url` added. */
export function withAsUrl(path: string): string {
  return `${path}${path.includes("?") ? "&" : "?"}as=url`;
}

/** What a `?as=url` download request answered. */
export async function readDirectAnswer(res: Response): Promise<DirectAnswer> {
  const type = res.headers.get("content-type") ?? "";
  // A file is sent with a Content-Disposition; the link answer is small JSON without one.
  if (!/application\/json/i.test(type) || res.headers.get("content-disposition")) return { kind: "bytes", response: res };
  try {
    const json = JSON.parse(await res.clone().text());
    if (json && typeof json === "object" && typeof json.direct === "boolean") {
      if (json.direct && typeof json.url === "string" && json.url) {
        return {
          kind: "direct",
          url: json.url,
          name: typeof json.name === "string" ? json.name : undefined,
          mimeType: typeof json.mimeType === "string" ? json.mimeType : undefined,
        };
      }
      return { kind: "stream" };
    }
  } catch {
    // a JSON file, not a link answer
  }
  return { kind: "bytes", response: res };
}

/** Save from a presigned URL: a plain browser download (the URL carries the file name and type). */
export function openDirectDownload(url: string): void {
  const a = document.createElement("a");
  a.href = url;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}
