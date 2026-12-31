"use client"

import React from "react"
import { useRouter } from "next/navigation"
import { Loader2, Mic } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { useVoiceEnabled } from "@/store/voice"
import { useMultiTabStore } from "@/store/settings/multiTabSystem"
import { useVoiceInput } from "@/lib/voice/use-voice-input"
import { parseVoiceCommand } from "@/lib/voice/commands"
import { VoiceCaption } from "@/components/voice/voice-caption"

/**
 * Voice commands (lib/voice): click, say "open inbox", "go to sent", "new email"…, click again. Shown in the header
 * only once voice is on (Settings > Messages and composing). Anything that is not a command does nothing but say so.
 */
export const VoiceCommandButton = React.memo(() => {
    const enabled = useVoiceEnabled()
    const router = useRouter()
    const createTab = useMultiTabStore((s) => s.createTab)
    const { state, partial, level, toggle } = useVoiceInput({
        onText: (text) => {
            const command = parseVoiceCommand(text)
            if (!command) {
                toast(`Heard “${text}”`, { description: "That is not a command. Try “Open inbox” or “New email”." })
                return
            }
            if (command.kind === "compose") createTab()
            else router.push(command.path)
            toast.success(command.label, { description: `“${text}”` })
        },
        onError: (message) => toast.error(message),
    })

    if (!enabled) return null

    const label = state === "recording" ? "Listening… click when done" : state === "transcribing" ? "Understanding…" : "Voice command"
    return (
        <>
        <VoiceCaption state={state} partial={partial} level={level} hint="Say a command, like “Open inbox”" />
        <Tooltip delayDuration={100}>
            <TooltipTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={label}
                    aria-pressed={state === "recording"}
                    disabled={state === "transcribing"}
                    onClick={() => void toggle()}
                    className={cn(
                        "h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors duration-150",
                        state === "recording" && "bg-red-500/10 text-red-500 hover:bg-red-500/15 hover:text-red-500",
                    )}
                >
                    {state === "transcribing"
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : <Mic className={cn("h-4 w-4", state === "recording" && "animate-pulse")} />}
                </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">{label}</TooltipContent>
        </Tooltip>
        </>
    )
})
VoiceCommandButton.displayName = "VoiceCommandButton"
