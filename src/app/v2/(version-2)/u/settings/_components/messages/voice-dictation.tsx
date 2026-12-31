"use client"

import { memo, useEffect, useState } from "react"
import { Mic } from "lucide-react"
import { toast } from "sonner"
import { Progress } from "@/components/ui/progress"
import {
    AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
    AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useVoiceEnabled, useVoiceStore } from "@/store/voice"
import { voiceSupported } from "@/lib/voice/asr-client"
import { VOICE_COMMAND_EXAMPLES } from "@/lib/voice/commands"
import { SettingsSection, SettingToggleRow } from "../shared"

/**
 * Voice, per device: dictation in the composer and voice commands from the header (lib/voice). Off until turned on;
 * turning it on asks first, then downloads the speech model once. Turning it off keeps the model.
 */
function VoiceDictation() {
    const enabled = useVoiceEnabled()
    const { downloading, progress, error, enable, disable } = useVoiceStore()
    const [asking, setAsking] = useState(false)
    const [supported, setSupported] = useState(true)

    useEffect(() => setSupported(voiceSupported()), [])
    useEffect(() => { if (error) toast.error(error) }, [error])

    const onToggle = (on: boolean) => {
        if (!on) {
            disable()
            toast.success("Voice turned off", { description: "The speech model stays on this device for next time." })
            return
        }
        setAsking(true)
    }

    const download = async () => {
        setAsking(false)
        await enable()
        if (useVoiceStore.getState().enabled) toast.success("Voice is on", { description: "Use the microphone in the composer, or in the top bar for commands." })
    }

    return (
        <SettingsSection
            title="Voice"
            description="Dictate emails and give voice commands. Speech is turned into text on this device: your audio never leaves it."
            icon={<Mic className="size-5" />}
        >
            <SettingToggleRow
                label="Voice dictation and commands"
                description={supported
                    ? "Downloads a small speech model and its runtime (about 30 to 50 MB) once, for this browser. English only."
                    : "This browser cannot record audio or run the speech model."}
                checked={enabled || downloading}
                onCheckedChange={onToggle}
                disabled={!supported || downloading}
            />

            {downloading && (
                <div className="space-y-1.5 px-2 py-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Downloading the speech model…</span>
                        <span className="tabular-nums">{progress === null ? "" : `${Math.round(progress * 100)}%`}</span>
                    </div>
                    <Progress value={progress === null ? 5 : Math.round(progress * 100)} className="h-1.5" />
                </div>
            )}

            {enabled && (
                <div className="space-y-2 px-2 py-3 text-sm">
                    <p className="text-muted-foreground">
                        In the composer, click the microphone, speak, and click it again: the text goes where your cursor is.
                        For commands, click the microphone in the top bar and say one of these:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                        {VOICE_COMMAND_EXAMPLES.map((example) => (
                            <span key={example} className="rounded-md border border-border/60 bg-muted/40 px-2 py-0.5 text-xs">“{example}”</span>
                        ))}
                    </div>
                </div>
            )}

            <AlertDialog open={asking} onOpenChange={setAsking}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Download the speech model?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Voice uses Moonshine Tiny, a small open-source speech model. It and its runtime (about 30 to 50 MB) are downloaded once
                            for this browser and runs on this device, so your audio is never sent anywhere. It understands English.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Not now</AlertDialogCancel>
                        <AlertDialogAction onClick={() => void download()}>Download and turn on</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </SettingsSection>
    )
}

export default memo(VoiceDictation)
