"use client"
/**
 * A PDF drawn page by page with pdf.js, for browsers that can't show one in a frame (Chrome on Android shows a blank
 * frame, and the Android app's WebView too: attachment-kind.needsPdfFallback). Each page is drawn at the viewer's
 * width when it scrolls near and released when it is far again, so a long PDF doesn't fill a phone's memory.
 * Nothing in the PDF runs (pdf.js draws it; no annotation layer, no scripting).
 */
import React from "react"
import { Download, FileWarning, Loader2 } from "lucide-react"
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from "pdfjs-dist"

/** Pages drawn at most; the rest are in the download. */
const MAX_PAGES = 300
/** Pages within this distance of the screen are drawn; past twice that, released. */
const DRAW_MARGIN_PX = 800
/** Sharpness on dense screens, capped: a phone page at 3x is a canvas of several megabytes. */
const MAX_PIXEL_RATIO = 2
/** Until a page's own size is known: A4 portrait. */
const DEFAULT_ASPECT = 1.414

type Pdfjs = typeof import("pdfjs-dist")
let pdfjsLoading: Promise<Pdfjs> | null = null

/** pdf.js, loaded once and only when a PDF needs it, with its worker on its own thread. */
function loadPdfjs(): Promise<Pdfjs> {
  if (!pdfjsLoading) {
    pdfjsLoading = import("pdfjs-dist")
      .then((pdfjs) => {
        if (!pdfjs.GlobalWorkerOptions.workerPort) {
          pdfjs.GlobalWorkerOptions.workerPort = new Worker(new URL("./pdf.worker.ts", import.meta.url), {
            type: "module",
            name: "airsend-pdf",
          })
        }
        return pdfjs
      })
      .catch((error) => {
        pdfjsLoading = null
        throw error
      })
  }
  return pdfjsLoading
}

export function PdfPages({ bytes, name, onDownload }: {
  bytes: Uint8Array
  name: string
  onDownload: () => void
}) {
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const [width, setWidth] = React.useState(0)
  const [doc, setDoc] = React.useState<PDFDocumentProxy | null>(null)
  const [failed, setFailed] = React.useState(false)

  // The width pages are drawn at: the viewer's, less its padding
  React.useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const measure = () => setWidth(Math.max(0, Math.floor(el.clientWidth - 24)))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // One PDF per mount (the viewer keys this by attachment), so no state is carried over from another
  React.useEffect(() => {
    let cancelled = false
    let loadingTask: { destroy: () => Promise<void> } | null = null
    loadPdfjs()
      .then((pdfjs) => {
        if (cancelled) return null
        // A copy: pdf.js takes the buffer over (transfers it to its worker)
        const task = pdfjs.getDocument({ data: bytes.slice(), stopAtErrors: false })
        loadingTask = task
        return task.promise
      })
      .then((loaded) => {
        if (!loaded) return
        // pdf.js 6 releases a document through its loading task
        if (cancelled) void loaded.loadingTask.destroy()
        else setDoc(loaded)
      })
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
      void loadingTask?.destroy()
    }
  }, [bytes])

  // The document goes with the viewer (or when another PDF opens)
  React.useEffect(() => () => {
    if (doc) void doc.loadingTask.destroy()
  }, [doc])

  const pages = doc ? Math.min(doc.numPages, MAX_PAGES) : 0

  return (
    <div ref={scrollRef} className="h-full w-full overflow-auto px-3 py-3">
      {failed ? (
        <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
          <FileWarning className="size-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">This PDF can&apos;t be shown here.</p>
          <button
            type="button"
            onClick={onDownload}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Download className="size-4" /> Download {name}
          </button>
        </div>
      ) : !doc || width === 0 ? (
        <div className="flex h-full items-center justify-center">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="mx-auto flex flex-col items-center gap-3">
          {Array.from({ length: pages }, (_, i) => (
            <PdfPage key={i + 1} doc={doc} number={i + 1} width={width} root={scrollRef} />
          ))}
          {doc.numPages > MAX_PAGES && (
            <p className="py-2 text-xs text-muted-foreground">
              The first {MAX_PAGES} of {doc.numPages} pages. Download the PDF for the rest.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/** One page: a box of the page's shape, drawn while it is near the screen and released when it is far. */
function PdfPage({ doc, number, width, root }: {
  doc: PDFDocumentProxy
  number: number
  width: number
  root: React.RefObject<HTMLDivElement | null>
}) {
  const boxRef = React.useRef<HTMLDivElement>(null)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const [aspect, setAspect] = React.useState(DEFAULT_ASPECT)
  const [near, setNear] = React.useState(false)

  // Near: within DRAW_MARGIN_PX of the screen. Far again: past twice that (so scrolling back a little keeps it).
  React.useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const draw = new IntersectionObserver(([entry]) => entry?.isIntersecting && setNear(true), {
      root: root.current,
      rootMargin: `${DRAW_MARGIN_PX}px 0px`,
    })
    const release = new IntersectionObserver(([entry]) => entry && !entry.isIntersecting && setNear(false), {
      root: root.current,
      rootMargin: `${DRAW_MARGIN_PX * 2}px 0px`,
    })
    draw.observe(el)
    release.observe(el)
    return () => {
      draw.disconnect()
      release.disconnect()
    }
  }, [root])

  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (!near) {
      // Released: a canvas of no size holds no pixels
      canvas.width = 0
      canvas.height = 0
      return
    }
    let cancelled = false
    let task: RenderTask | null = null
    let page: PDFPageProxy | null = null
    doc
      .getPage(number)
      .then((loaded) => {
        if (cancelled) return
        page = loaded
        const base = loaded.getViewport({ scale: 1 })
        setAspect(base.height / base.width)
        const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
        const viewport = loaded.getViewport({ scale: (width / base.width) * ratio })
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        task = loaded.render({ canvas, viewport })
        return task.promise
      })
      .catch(() => { /* cancelled, or a page that can't be drawn: its box stays blank */ })
    return () => {
      cancelled = true
      task?.cancel()
      page?.cleanup()
    }
  }, [doc, number, width, near])

  return (
    <div
      ref={boxRef}
      className="relative overflow-hidden rounded-sm bg-white shadow-sm"
      style={{ width, height: Math.round(width * aspect) }}
    >
      <canvas ref={canvasRef} aria-label={`Page ${number}`} className="block h-full w-full" />
    </div>
  )
}
