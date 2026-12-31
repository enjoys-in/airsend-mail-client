/// <reference lib="webworker" />
/**
 * Speech to text on this device: Moonshine Tiny (UsefulSensors, MIT; 27M parameters, English) through Transformers.js,
 * in a worker so the page never waits on it. The model is downloaded once (about 28 MB, 8-bit, plus the ONNX runtime from the jsDelivr CDN) when the user turns
 * voice on, and kept by the browser (Cache Storage); the audio never leaves the device.
 *
 * Messages in:  { id, type: "load" } | { id, type: "transcribe", samples: Float32Array (16 kHz mono, a copy) }
 * Messages out: { type: "progress", loaded, total } | { id, type: "loaded" } | { id, type: "result", text }
 *               | { id, type: "error", message }
 */
import { env, pipeline } from "@huggingface/transformers"

export const ASR_MODEL = "onnx-community/moonshine-tiny-ONNX"

env.allowLocalModels = false
env.useBrowserCache = true

const SAMPLE_RATE = 16_000
/** Sent with every result: the console shows which worker answered (asr-client.ts logs it). */
const WORKER_VERSION = "speech-2"

type Transcriber = (audio: Float32Array, options?: { max_new_tokens?: number }) => Promise<{ text: string } | { text: string }[]>

let transcriber: Promise<Transcriber> | null = null
// Bytes downloaded and expected, per model file, for one progress figure
const files = new Map<string, { loaded: number; total: number }>()

function load(): Promise<Transcriber> {
  if (!transcriber) {
    transcriber = pipeline("automatic-speech-recognition", ASR_MODEL, {
      device: "wasm",
      dtype: "q8",
      progress_callback: (p: { status?: string; file?: string; loaded?: number; total?: number }) => {
        if (p.status !== "progress" || !p.file) return
        files.set(p.file, { loaded: p.loaded ?? 0, total: p.total ?? 0 })
        let loaded = 0, total = 0
        for (const f of files.values()) { loaded += f.loaded; total += f.total }
        self.postMessage({ type: "progress", loaded, total })
      },
    }) as unknown as Promise<Transcriber>
    // A failed load can be tried again
    transcriber.catch(() => { transcriber = null })
  }
  return transcriber
}

self.onmessage = async (event: MessageEvent<{ id: number; type: "load" | "transcribe"; samples?: number[] | Float32Array; audio?: Float32Array }>) => {
  // samples, or audio (the same copy, sent under both names for workers of older builds)
  const { id, type } = event.data
  const samples = event.data.samples ?? event.data.audio
  try {
    const asr = await load()
    if (type === "load") {
      self.postMessage({ id, type: "loaded" })
      return
    }
    const audio = samples instanceof Float32Array ? samples : new Float32Array(samples ?? [])
    if (audio.length === 0) {
      console.warn("[voice:worker] received no audio")
      self.postMessage({ id, type: "error", message: "The recording reached the speech model empty" })
      return
    }
    const seconds = audio.length / SAMPLE_RATE
    // Moonshine's own limit (6 tokens a second), at least 6: Transformers.js rounds the seconds down, so a clip
    // under a second would get no tokens at all
    const max_new_tokens = Math.max(6, Math.ceil(seconds) * 6)
    const started = performance.now()
    const out = await asr(audio, { max_new_tokens })
    const text = (Array.isArray(out) ? out.map((o) => o.text).join(" ") : out.text ?? "").trim()
    console.info(`[voice:worker] ${audio.length} samples (${seconds.toFixed(1)} s), ${max_new_tokens} tokens max, ${Math.round(performance.now() - started)} ms:`, JSON.stringify(text))
    self.postMessage({ id, type: "result", text, worker: WORKER_VERSION })
  } catch (error) {
    console.error("[voice:worker] failed:", error)
    self.postMessage({ id, type: "error", message: error instanceof Error ? error.message : String(error) })
  }
}
