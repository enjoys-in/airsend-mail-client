/// <reference lib="webworker" />
/**
 * Speech to text on this device: Moonshine Tiny (UsefulSensors, MIT; 27M parameters, English) through Transformers.js,
 * in a worker so the page never waits on it. The model is downloaded once (about 28 MB, 8-bit, plus the ONNX runtime from the jsDelivr CDN) when the user turns
 * voice on, and kept by the browser (Cache Storage); the audio never leaves the device.
 *
 * Messages in:  { id, type: "load" } | { id, type: "transcribe", audio: Float32Array (16 kHz mono) }
 * Messages out: { type: "progress", loaded, total } | { id, type: "loaded" } | { id, type: "result", text }
 *               | { id, type: "error", message }
 */
import { env, pipeline } from "@huggingface/transformers"

export const ASR_MODEL = "onnx-community/moonshine-tiny-ONNX"

env.allowLocalModels = false
env.useBrowserCache = true

type Transcriber = (audio: Float32Array) => Promise<{ text: string } | { text: string }[]>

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

self.onmessage = async (event: MessageEvent<{ id: number; type: "load" | "transcribe"; audio?: Float32Array }>) => {
  const { id, type, audio } = event.data
  try {
    const asr = await load()
    if (type === "load") {
      self.postMessage({ id, type: "loaded" })
      return
    }
    if (!audio || audio.length === 0) {
      self.postMessage({ id, type: "result", text: "" })
      return
    }
    const out = await asr(audio)
    const text = (Array.isArray(out) ? out.map((o) => o.text).join(" ") : out.text ?? "").trim()
    self.postMessage({ id, type: "result", text })
  } catch (error) {
    self.postMessage({ id, type: "error", message: error instanceof Error ? error.message : String(error) })
  }
}
