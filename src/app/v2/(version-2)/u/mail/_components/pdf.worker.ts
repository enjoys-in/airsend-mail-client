// pdf.js's worker, started as the mail body's SQLite worker is (new Worker(new URL("./…", import.meta.url))): loading
// the build registers its message handler on the worker's own port. Used by pdf-pages.tsx.
import "pdfjs-dist/build/pdf.worker.min.mjs"
