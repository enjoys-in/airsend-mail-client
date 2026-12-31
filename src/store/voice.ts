import { useEffect } from "react"
import { create } from "zustand"
import { loadModel } from "@/lib/voice/asr-client"

/**
 * Voice (dictation and voice commands), per device: off until the user turns it on in Settings, which downloads the
 * speech model once (lib/voice). `enabled` is true only once the model is on this device; the composer's and the
 * header's microphone buttons show only then. Turning it off only hides them: the model stays in the browser's cache,
 * so turning it on again needs no download.
 */
const KEY = "airsend.voice.enabled"

const readEnabled = () => {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(KEY) === "1"
  } catch {
    return false
  }
}

interface VoiceState {
  enabled: boolean
  downloading: boolean
  /** Download progress, 0 to 1 (null while the size is unknown). */
  progress: number | null
  error: string | null
  /** Downloads the model, then turns voice on. */
  enable: () => Promise<void>
  /** Turns voice off (the model stays on this device). */
  disable: () => void
  /** Reads the saved choice (after hydration: localStorage is not there on the server). */
  hydrate: () => void
}

export const useVoiceStore = create<VoiceState>((set, get) => ({
  enabled: false,
  downloading: false,
  progress: null,
  error: null,
  hydrate: () => set({ enabled: readEnabled() }),
  enable: async () => {
    if (get().downloading) return
    set({ downloading: true, progress: null, error: null })
    try {
      await loadModel((loaded, total) => set({ progress: total > 0 ? Math.min(1, loaded / total) : null }))
      try { window.localStorage.setItem(KEY, "1") } catch { /* private mode: on for this visit only */ }
      set({ enabled: true, downloading: false, progress: 1 })
    } catch (error) {
      set({ downloading: false, error: error instanceof Error ? error.message : "The speech model could not be downloaded" })
    }
  },
  disable: () => {
    try { window.localStorage.removeItem(KEY) } catch { /* nothing kept */ }
    set({ enabled: false, progress: null, error: null })
  },
}))

/** Whether voice is on for this device (read from the browser once mounted). */
export function useVoiceEnabled(): boolean {
  const enabled = useVoiceStore((s) => s.enabled)
  useEffect(() => { useVoiceStore.getState().hydrate() }, [])
  return enabled
}
