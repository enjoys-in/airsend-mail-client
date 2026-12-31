"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { SAMPLE_RATE, startRecording, type Recording } from "./recorder"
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
          const text = await transcribe(audio)
          if (recording.current !== current || !text) return
          setPartial(text)
          handlersRef.current.onPartial?.(text)
        } catch {
          // A live read that fails waits for the next one; the final text is read on its own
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
      // The worker reads one thing at a time: let a live read finish first
      await partialRun.current?.catch(() => undefined)
      const text = audio.length > 0 ? await transcribe(audio) : ""
      if (text) {
        handlersRef.current.onText(text)
        delivered = true
      }
    } catch (error) {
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

  return { state, partial, toggle, cancel }
}
