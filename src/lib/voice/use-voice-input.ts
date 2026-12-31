"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { SAMPLE_RATE, rms, startRecording, type Recording } from "./recorder"
import { transcribe } from "./asr-client"

export type VoiceInputState = "idle" | "recording" | "transcribing"

/** How often the live text is brought up to date while recording (a read starts only once the last one is done). */
const PARTIAL_EVERY_MS = 1200

export interface VoiceInputHandlers {
  /** The final text, read from the whole recording (not called when nothing was said). */
  onText: (text: string) => void
  /** What has been said so far, while recording: each call replaces the last. */
  onPartial?: (text: string) => void
  /** Recording started. */
  onStart?: () => void
  /** Nothing came of it (error, or cancelled): the live text should go. */
  onAbort?: () => void
  onError?: (message: string) => void
}

/**
 * Click to record, click again to get the text (lib/voice). While recording, `partial` (and onPartial) is what has
 * been said so far, in real time: the model has no streaming, so the whole recording so far is read again every
 * PARTIAL_EVERY_MS, one read at a time. The final text is read once more from the whole recording when it stops.
 * Unmounting stops the microphone.
 */
export function useVoiceInput(handlers: VoiceInputHandlers) {
  const [state, setState] = useState<VoiceInputState>("idle")
  const [partial, setPartial] = useState("")
  const recording = useRef<Recording | null>(null)
  const partialRun = useRef<Promise<void> | null>(null)
  const handlersRef = useRef(handlers)
  handlersRef.current = handlers

  // The live text: one read of the recording so far at a time
  useEffect(() => {
    if (state !== "recording") return
    const timer = setInterval(() => {
      const current = recording.current
      if (!current || partialRun.current) return
      partialRun.current = (async () => {
        try {
          const audio = await current.snapshot()
          if (audio.length < SAMPLE_RATE / 2 || recording.current !== current) return
          const seconds = audio.length / SAMPLE_RATE
          const started = performance.now()
          const text = await transcribe(audio)
          console.debug(`[voice] live: ${seconds.toFixed(1)} s read in ${Math.round(performance.now() - started)} ms:`, JSON.stringify(text))
          if (recording.current !== current || !text) return
          setPartial(text)
          handlersRef.current.onPartial?.(text)
        } catch (error) {
          // A live read that fails waits for the next one; the final text is read on its own
          console.warn("[voice] live read failed:", error)
        } finally {
          partialRun.current = null
        }
      })()
    }, PARTIAL_EVERY_MS)
    return () => clearInterval(timer)
  }, [state])

  const finish = useCallback(async () => {
    const current = recording.current
    if (!current) return
    recording.current = null
    setState("transcribing")
    let delivered = false
    try {
      const audio = await current.stop()
      // Measured before the audio goes to the worker (it is handed over, not copied)
      const seconds = audio.length / SAMPLE_RATE
      const loudness = rms(audio)
      // The worker reads one thing at a time: let a live read finish first
      await partialRun.current?.catch(() => undefined)
      const started = performance.now()
      const text = audio.length > 0 ? await transcribe(audio) : ""
      console.info(`[voice] ${seconds.toFixed(1)} s recorded (level ${loudness.toFixed(4)}), read in ${Math.round(performance.now() - started)} ms:`, JSON.stringify(text))
      if (text) {
        handlersRef.current.onText(text)
        delivered = true
      } else {
        // Say why nothing came: no sound at all, too short, or sound without words the model made out
        handlersRef.current.onError?.(
          seconds < 1 ? "That was too short. Speak for at least a second, then click stop."
            : loudness < 0.003 ? "No sound reached the microphone. Check that the right microphone is selected and not muted."
              : "No words were recognized. Speak a little closer to the microphone, in English.",
        )
      }
    } catch (error) {
      console.error("[voice] speech recognition failed:", error)
      handlersRef.current.onError?.(error instanceof Error ? error.message : "Speech recognition failed")
    } finally {
      if (!delivered) handlersRef.current.onAbort?.()
      setState("idle")
      setPartial("")
    }
  }, [])

  const toggle = useCallback(async () => {
    if (state === "transcribing") return
    if (recording.current) {
      await finish()
      return
    }
    try {
      setPartial("")
      recording.current = await startRecording(() => void finish())
      handlersRef.current.onStart?.()
      setState("recording")
    } catch (error) {
      const denied = error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError")
      handlersRef.current.onError?.(denied ? "Microphone access is blocked. Allow it in the browser's site settings." : "The microphone could not start")
    }
  }, [state, finish])

  const cancel = useCallback(() => {
    recording.current?.cancel()
    recording.current = null
    handlersRef.current.onAbort?.()
    setState("idle")
    setPartial("")
  }, [])

  useEffect(() => () => { recording.current?.cancel() }, [])

  // The microphone level now (0 to 1), for the caption's meter; 0 when not recording
  const level = useCallback(() => recording.current?.level() ?? 0, [])

  return { state, partial, level, toggle, cancel }
}
