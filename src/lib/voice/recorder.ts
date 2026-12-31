/**
 * Records the microphone and hands back 16 kHz mono samples, what the speech model takes. Recording stops itself
 * after MAX_SECONDS. The microphone is released as soon as recording stops or is cancelled.
 */
export const SAMPLE_RATE = 16_000
// Moonshine reads short clips best: one dictation is at most this long (click again to go on)
export const MAX_SECONDS = 30

export interface Recording {
  /** Stops and returns the audio as 16 kHz mono samples. */
  stop: () => Promise<Float32Array>
  /** Stops and throws the audio away. */
  cancel: () => void
  /** The audio so far, still recording (for the live caption); empty until the first second is in. */
  snapshot: () => Promise<Float32Array>
}

/** How often the recorder hands over what it has, so a snapshot can be taken while it runs. */
const SLICE_MS = 1000

export async function startRecording(onAutoStop?: () => void): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  })
  const recorder = new MediaRecorder(stream)
  const chunks: Blob[] = []
  recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data) }
  const stopped = new Promise<void>((resolve) => { recorder.onstop = () => resolve() })
  const release = () => stream.getTracks().forEach((t) => t.stop())
  recorder.start(SLICE_MS)
  const limit = setTimeout(() => { if (recorder.state === "recording") onAutoStop?.() }, MAX_SECONDS * 1000)

  const finish = async (): Promise<Blob> => {
    clearTimeout(limit)
    if (recorder.state !== "inactive") recorder.stop()
    await stopped
    release()
    return new Blob(chunks, { type: recorder.mimeType || "audio/webm" })
  }

  return {
    stop: async () => toMono16k(await finish()),
    cancel: () => { void finish() },
    // The slices from the start make a whole file (its header is in the first one)
    snapshot: async () => (chunks.length === 0
      ? new Float32Array(0)
      : toMono16k(new Blob(chunks.slice(), { type: recorder.mimeType || "audio/webm" })).catch(() => new Float32Array(0))),
  }
}

/** Decodes recorded audio and resamples it to 16 kHz mono. */
async function toMono16k(blob: Blob): Promise<Float32Array> {
  if (blob.size === 0) return new Float32Array(0)
  const data = await blob.arrayBuffer()
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ctx = new AudioCtx()
  try {
    const decoded = await ctx.decodeAudioData(data)
    const length = Math.max(1, Math.ceil(decoded.duration * SAMPLE_RATE))
    const offline = new OfflineAudioContext(1, length, SAMPLE_RATE)
    const source = offline.createBufferSource()
    source.buffer = decoded
    source.connect(offline.destination)
    source.start()
    const rendered = await offline.startRendering()
    return rendered.getChannelData(0).slice()
  } finally {
    void ctx.close()
  }
}
