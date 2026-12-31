import { useEffect } from "react"
import { create } from "zustand"
import { toast } from "sonner"
import { loadModel } from "@/lib/voice/asr-client"

/**
 * Voice (dictation and voice commands), per device: off until the user turns it on in Settings, which downloads the
 * speech model once (lib/voice). `enabled` is true only once the model is on this device; the composer's and the
 * header's microphone buttons show only then. Turning it off only hides them: the model stays in the browser's cache,
 * so turning it on again needs no download.
 */
const KEY = "airsend.voice.enabled"
const TOAST_ID = "voice-model-download"

const mb = (bytes: number) => `${(bytes / 1_048_576).toFixed(bytes < 10 * 1_048_576 ? 1 : 0)} MB`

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
    // A notification that follows the download wherever the user goes, updated in place
    toast.loading("Downloading the speech model…", { id: TOAST_ID, description: "Starting…", duration: Infinity })
    let shown = -1
    try {
      await loadModel((loaded, total) => {
        const progress = total > 0 ? Math.min(1, loaded / total) : null
        set({ progress })
        const pct = progress === null ? -1 : Math.floor(progress * 100)
        if (pct === shown) return
        shown = pct
        toast.loading("Downloading the speech model…", {
          id: TOAST_ID,
          duration: Infinity,
          description: progress === null ? `${mb(loaded)} so far` : `${pct}% · ${mb(loaded)} of ${mb(total)}`,
        })
      })
      try { window.localStorage.setItem(KEY, "1") } catch { /* private mode: on for this visit only */ }
      set({ enabled: true, downloading: false, progress: 1 })
      toast.success("Voice is ready", {
        id: TOAST_ID,
        duration: 5000,
        description: "Use the microphone in the composer to dictate, or the one in the top bar for commands.",
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : "The speech model could not be downloaded"
      set({ downloading: false, error: message })
      toast.error("The speech model could not be downloaded", { id: TOAST_ID, duration: 8000, description: message })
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
