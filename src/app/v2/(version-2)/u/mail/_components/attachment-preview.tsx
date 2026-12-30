"use client"

import React from "react"
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { needsPdfFallback, TEXT_PREVIEW_LIMIT, viewerMimeType, type AttachmentKind } from "@/lib/mail/attachment-kind"
import { PdfPages } from "./pdf-pages"

/** An attachment as the viewer gets it: its bytes (postal-mime gives an ArrayBuffer), name, type and kind. */
export interface PreviewItem {
  name: string
  mimeType?: string | null
  kind: Exclude<AttachmentKind, null>
  content: ArrayBuffer | Uint8Array | string
}

/** The attachment's bytes, whatever form the parser gave them in. */
export function attachmentBytes(content: ArrayBuffer | Uint8Array | string | null | undefined): Uint8Array {
  if (!content) return new Uint8Array()
  if (typeof content === "string") return new TextEncoder().encode(content)
  return content instanceof ArrayBuffer ? new Uint8Array(content) : new Uint8Array(content)
}

/**
 * The mail's attachment viewer: an image, a PDF (the browser's own viewer) or a text file (as plain text, never
 * rendered as markup), in a dialog over the mail (the whole screen on phones). Arrows (and the keyboard's left and
 * right) go through the other attachments that open here; Download saves the one on screen.
 */
export function AttachmentPreview({
  items,
  index,
  onIndexChange,
  onClose,
  onDownload,
}: {
  items: PreviewItem[]
  /** The attachment on screen (in `items`), or null when the viewer is closed. */
  index: number | null
  onIndexChange: (index: number) => void
  onClose: () => void
  onDownload: (item: PreviewItem) => void
}) {
  const item = index !== null ? items[index] : undefined
  const count = items.length
  // No PDF viewer in this browser (Chrome on Android, the Android app's WebView): pdf.js draws the pages instead
  const drawPdf = React.useMemo(() => typeof navigator !== "undefined" && needsPdfFallback(navigator), [])
  const pdfBytes = React.useMemo(
    () => (item && item.kind === "pdf" && drawPdf ? attachmentBytes(item.content) : null),
    [item, drawPdf],
  )

  // The open attachment's bytes as a blob URL (images and PDFs), released when another opens or the viewer closes.
  // The type is the viewer's, never the mail's: a file labelled text/html is never given to the browser as HTML.
  const url = React.useMemo(() => {
    if (!item || item.kind === "text" || (item.kind === "pdf" && drawPdf)) return null
    return URL.createObjectURL(new Blob([attachmentBytes(item.content) as BlobPart], { type: viewerMimeType(item.kind, item.mimeType) }))
  }, [item, drawPdf])
  React.useEffect(() => () => {
    if (url) URL.revokeObjectURL(url)
  }, [url])

  const text = React.useMemo(() => {
    if (!item || item.kind !== "text") return null
    const bytes = attachmentBytes(item.content)
    const shown = new TextDecoder("utf-8", { fatal: false }).decode(bytes.subarray(0, TEXT_PREVIEW_LIMIT))
    return bytes.length > TEXT_PREVIEW_LIMIT ? `${shown}\n\n… (the rest is in the download)` : shown
  }, [item])

  const go = React.useCallback(
    (step: number) => {
      if (index === null || count < 2) return
      onIndexChange((index + step + count) % count)
    },
    [index, count, onIndexChange],
  )

  React.useEffect(() => {
    if (index === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1)
      if (e.key === "ArrowLeft") go(-1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [index, go])

  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        hideCloseButton
        className={cn(
          "flex flex-col gap-0 overflow-hidden p-0",
          "h-[100dvh] max-w-none rounded-none sm:h-[88dvh] sm:max-w-5xl sm:rounded-xl",
        )}
      >
        {item && (
          <>
            <div className="flex shrink-0 items-center gap-2 border-b border-border/60 px-3 py-2">
              <DialogTitle className="min-w-0 flex-1 truncate text-sm font-medium">{item.name}</DialogTitle>
              {count > 1 && (
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  {(index ?? 0) + 1} / {count}
                </span>
              )}
              <ViewerButton label="Download" onClick={() => onDownload(item)}>
                <Download className="size-4" />
              </ViewerButton>
              <ViewerButton label="Close" onClick={onClose}>
                <X className="size-4" />
              </ViewerButton>
            </div>

            <div className="relative min-h-0 flex-1 bg-muted/30">
              {item.kind === "image" && url && (
                <div className="flex h-full w-full items-center justify-center p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={item.name} className="max-h-full max-w-full object-contain" />
                </div>
              )}
              {item.kind === "pdf" && url && (
                <iframe src={url} title={item.name} className="h-full w-full border-0 bg-white" />
              )}
              {item.kind === "pdf" && pdfBytes && (
                <PdfPages key={index ?? 0} bytes={pdfBytes} name={item.name} onDownload={() => onDownload(item)} />
              )}
              {item.kind === "text" && (
                <pre className="h-full w-full overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-[13px] leading-relaxed text-foreground">
                  {text}
                </pre>
              )}

              {count > 1 && (
                <>
                  <ViewerButton label="Previous attachment" onClick={() => go(-1)} className="absolute left-2 top-1/2 -translate-y-1/2 bg-background/80 shadow">
                    <ChevronLeft className="size-5" />
                  </ViewerButton>
                  <ViewerButton label="Next attachment" onClick={() => go(1)} className="absolute right-2 top-1/2 -translate-y-1/2 bg-background/80 shadow">
                    <ChevronRight className="size-5" />
                  </ViewerButton>
                </>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function ViewerButton({ label, onClick, className, children }: {
  label: string
  onClick: () => void
  className?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors",
        "hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {children}
    </button>
  )
}
