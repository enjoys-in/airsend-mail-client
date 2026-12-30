/**
 * Which attachments open in the mail's attachment viewer, and how: images, PDFs and plain text. Anything else is
 * downloaded. Decided by the attachment's MIME type, then its file name's extension (senders often send
 * application/octet-stream). Pure, so it runs under the unit tests (attachment-kind.test.ts).
 */

export type AttachmentKind = "image" | "pdf" | "text" | null

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "gif", "webp", "bmp", "avif", "svg", "ico"])
const TEXT_EXTENSIONS = new Set(["txt", "log", "csv", "md", "json", "xml", "ics"])

/** At most this much text is shown in the viewer (the rest is in the download). */
export const TEXT_PREVIEW_LIMIT = 1_000_000

export function attachmentKind(mimeType: string | null | undefined, filename: string | null | undefined): AttachmentKind {
  const mime = (mimeType ?? "").toLowerCase().split(";")[0].trim()
  const ext = (filename ?? "").toLowerCase().split(".").pop() ?? ""
  if (mime.startsWith("image/")) return "image"
  if (mime === "application/pdf") return "pdf"
  if (mime === "text/plain" || mime === "text/csv" || mime === "text/markdown") return "text"
  // A type that says nothing (octet-stream, empty): the extension decides
  if (!mime || mime === "application/octet-stream" || mime === "binary/octet-stream") {
    if (IMAGE_EXTENSIONS.has(ext)) return "image"
    if (ext === "pdf") return "pdf"
    if (TEXT_EXTENSIONS.has(ext)) return "text"
  }
  return null
}

/** The type the viewer gives the file's bytes: never one a browser would run (an HTML file named .pdf stays a PDF). */
export function viewerMimeType(kind: Exclude<AttachmentKind, null>, mimeType: string | null | undefined): string {
  if (kind === "pdf") return "application/pdf"
  if (kind === "text") return "text/plain"
  const mime = (mimeType ?? "").toLowerCase().split(";")[0].trim()
  return mime.startsWith("image/") ? mime : "image/*"
}

/**
 * Whether the browser can't show a PDF inside the page, so the viewer draws the pages itself (pdf.js) instead of an
 * <iframe>: when it says it has no PDF viewer (navigator.pdfViewerEnabled false, as Chrome on Android does), and on
 * Android in any case (its WebView, the Android app, shows a PDF frame blank whatever it says).
 */
export function needsPdfFallback(nav: { pdfViewerEnabled?: boolean; userAgent?: string } | null | undefined): boolean {
  if (!nav) return false
  if (nav.pdfViewerEnabled === false) return true
  return /\bAndroid\b/i.test(nav.userAgent ?? "")
}
