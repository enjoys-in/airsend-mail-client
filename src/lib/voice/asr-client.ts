/**
 * The page's side of the speech worker (speech.worker.ts): one worker for the whole app, started on first use.
 * loadModel() downloads the model once (or reads it from the browser's cache); transcribe() turns 16 kHz mono
 * audio into text. Nothing is downloaded until loadModel() or transcribe() is called.
 */
type Pending = { resolve: (value: string) => void; reject: (error: Error) => void }

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, Pending>()
const progressListeners = new Set<(loaded: number, total: number) => void>()

function getWorker(): Worker {
  if (worker) return worker
  // speech.worker.ts (was asr.worker.ts: renamed so a copy cached under the old URL is never run again)
  worker = new Worker(new URL("./speech.worker.ts", import.meta.url), { type: "module", name: "airsend-speech" })
  worker.onmessage = (event: MessageEvent<{ id?: number; type: string; text?: string; message?: string; loaded?: number; total?: number; worker?: string }>) => {
    const msg = event.data
    if (msg.type === "progress") {
      for (const listener of progressListeners) listener(msg.loaded ?? 0, msg.total ?? 0)
      return
    }
    // Which worker answered: a reply without a version is an old worker (a cached copy, or a tab not reloaded)
    if (msg.type === "result") console.debug(`[voice] answered by speech worker ${msg.worker ?? "(old, no version)"}`)
    const job = msg.id !== undefined ? pending.get(msg.id) : undefined
    if (!job) return
    pending.delete(msg.id!)
    if (msg.type === "error") job.reject(new Error(msg.message || "Speech recognition failed"))
    else job.resolve(msg.text ?? "")
  }
  worker.onerror = (event) => {
    const error = new Error(event.message || "The speech model could not start")
    for (const job of pending.values()) job.reject(error)
    pending.clear()
    worker?.terminate()
    worker = null
  }
  return worker
}

function send(message: { type: "load" } | { type: "transcribe"; audio: Float32Array }): Promise<string> {
  const id = nextId++
  return new Promise<string>((resolve, reject) => {
    pending.set(id, { resolve, reject })
    // Copied, not transferred: a few hundred KB, and the samples arrive whole however the page made them (with the
    // buffer transferred instead, the worker answered at once with no text). Under both names, so a worker of an
    // older build still running in an open tab (it reads `audio`) gets them as well as the current one (`samples`).
    if (message.type === "transcribe") {
      const copy = message.audio.slice()
      getWorker().postMessage({ id, type: "transcribe", samples: copy, audio: copy })
    } else getWorker().postMessage({ id, ...message })
  })
}

/** Downloads the model (or loads it from the browser's cache); onProgress gets bytes so far and in all. */
export async function loadModel(onProgress?: (loaded: number, total: number) => void): Promise<void> {
  if (onProgress) progressListeners.add(onProgress)
  try {
    await send({ type: "load" })
  } finally {
    if (onProgress) progressListeners.delete(onProgress)
  }
}

/** The text spoken in `audio` (16 kHz mono). The worker gets a copy; `audio` stays usable. */
export function transcribe(audio: Float32Array): Promise<string> {
  return send({ type: "transcribe", audio })
}

/** Whether this browser can record and run the model at all. */
export function voiceSupported(): boolean {
  return typeof window !== "undefined"
    && typeof Worker !== "undefined"
    && typeof WebAssembly !== "undefined"
    && !!navigator.mediaDevices?.getUserMedia
    && typeof MediaRecorder !== "undefined"
}
