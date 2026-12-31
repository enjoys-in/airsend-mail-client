"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { startRecording, type Recording } from "./recorder"
import { transcribe } from "./asr-client"

export type VoiceInputState = "idle" | "recording" | "transcribing"

/**
 * Click to record, click again to get the text (lib/voice). `onText` gets what was said; an empty result calls
 * nothing. Unmounting stops the microphone.
 */
export function useVoiceInput(onText: (text: string) => void, onError?: (message: string) => void) {
  const [state, setState] = useState<VoiceInputState>("idle")
  const recording = useRef<Recording | null>(null)
  const textRef = useRef(onText)
  const errorRef = useRef(onError)
  textRef.current = onText
  errorRef.current = onError

  const finish = useCallback(async () => {
    const current = recording.current
    if (!current) return
    recording.current = null
    setState("transcribing")
    try {
      const audio = await current.stop()
      const text = audio.length > 0 ? await transcribe(audio) : ""
      if (text) textRef.current(text)
    } catch (error) {
      errorRef.current?.(error instanceof Error ? error.message : "Speech recognition failed")
    } finally {
      setState("idle")
    }
  }, [])

  const toggle = useCallback(async () => {
    if (state === "transcribing") return
    if (recording.current) {
      await finish()
      return
    }
    try {
      recording.current = await startRecording(() => void finish())
      setState("recording")
    } catch (error) {
      const denied = error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError")
      errorRef.current?.(denied ? "Microphone access is blocked. Allow it in the browser's site settings." : "The microphone could not start")
    }
  }, [state, finish])

  const cancel = useCallback(() => {
    recording.current?.cancel()
    recording.current = null
    setState("idle")
  }, [])

  useEffect(() => () => { recording.current?.cancel() }, [])

  return { state, toggle, cancel }
}
