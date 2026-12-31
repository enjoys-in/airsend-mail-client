"use client"

import { createPortal } from "react-dom"
import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Loader2 } from "lucide-react"
import type { VoiceInputState } from "@/lib/voice/use-voice-input"

/** How much of what was said the caption shows (the end of it). */
const CAPTION_CHARS = 220

/**
 * The live caption while the microphone is on (lib/voice): bottom center of the screen, "Listening…" and what has
 * been said so far, then "Writing it down…" while the final text is read. Gone once the text is in.
 */
/** Five bars that follow the microphone's input level: flat bars mean no sound is reaching it. */
function LevelMeter({ level }: { level: () => number }) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    let frame = 0
    const tick = () => {
      setValue(level())
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [level])
  return (
    <span className="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
      {[0.15, 0.35, 0.55, 0.75, 0.9].map((threshold, i) => (
        <span
          key={i}
          className={`w-[3px] rounded-full transition-[height,background-color] duration-75 ${value >= threshold * 0.6 ? "bg-red-500" : "bg-muted-foreground/30"}`}
          style={{ height: `${Math.max(3, Math.min(14, 3 + value * 14 * (0.6 + i * 0.12)))}px` }}
        />
      ))}
    </span>
  )
}

export function VoiceCaption({ state, partial, hint, level }: { state: VoiceInputState; partial: string; hint?: string; level?: () => number }) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return null

  const open = state !== "idle"
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="voice-caption"
          initial={{ opacity: 0, y: 16, x: "-50%" }}
          animate={{ opacity: 1, y: 0, x: "-50%" }}
          exit={{ opacity: 0, y: 16, x: "-50%" }}
          transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-6 left-1/2 z-[1000] w-[min(640px,calc(100vw-32px))] rounded-2xl border border-border/60 bg-background/95 px-4 py-3 shadow-lg backdrop-blur-md"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            {state === "recording" ? (
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500/60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
              </span>
            ) : (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            <span>{state === "recording" ? "Listening…" : "Writing it down…"}</span>
            {state === "recording" && level && <LevelMeter level={level} />}
            {state === "recording" && hint && <span className="ml-auto font-normal text-muted-foreground/70">{hint}</span>}
          </div>
          <p className="mt-1.5 min-h-[1.25rem] text-sm text-foreground">
            {partial
              // The latest words: a long dictation shows its end
              ? (partial.length > CAPTION_CHARS ? `…${partial.slice(partial.length - CAPTION_CHARS)}` : partial)
              : <span className="text-muted-foreground/60">Start speaking…</span>}
          </p>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
