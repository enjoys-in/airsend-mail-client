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
  /** The microphone's input level now, 0 to 1 (the caption's meter). */
  level: () => number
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

  // The input level, for the caption's meter: shows whether sound reaches the microphone at all
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const meter = new AudioCtx()
  const analyser = meter.createAnalyser()
  analyser.fftSize = 1024
  meter.createMediaStreamSource(stream).connect(analyser)
  const frame = new Float32Array(analyser.fftSize)

  const release = () => {
    stream.getTracks().forEach((t) => t.stop())
    void meter.close().catch(() => undefined)
  }
  recorder.start(SLICE_MS)
  const track = stream.getAudioTracks()[0]
  console.info("[voice] recording from", track?.label || "the default microphone", "as", recorder.mimeType || "(browser default)")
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
      : toMono16k(new Blob(chunks.slice(), { type: recorder.mimeType || "audio/webm" })).catch((error) => {
        console.warn("[voice] could not decode the audio so far:", error)
        return new Float32Array(0)
      })),
    level: () => {
      if (meter.state === "closed") return 0
      analyser.getFloatTimeDomainData(frame)
      return Math.min(1, rms(frame) * 5)
    },
  }
}

/** The loudness of samples (root mean square, 0 to 1). */
export function rms(samples: Float32Array): number {
  if (samples.length === 0) return 0
  let sum = 0
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i]
  return Math.sqrt(sum / samples.length)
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
