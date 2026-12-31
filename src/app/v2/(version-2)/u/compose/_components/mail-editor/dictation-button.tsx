"use client";

import { Loader2, Mic, Square } from "lucide-react";
import { toast } from "sonner";
import { useVoiceEnabled } from "@/store/voice";
import { useVoiceInput } from "@/lib/voice/use-voice-input";
import { useHtmlEditor } from "./mail-editor";
import { ToolButton } from "./toolbar-parts";

/**
 * Dictation (lib/voice): click, speak, click again, and the words go in at the cursor. Shown only once the user has
 * turned voice on in Settings (the speech model is on this device).
 */
export function DictationButton() {
  const enabled = useVoiceEnabled();
  const { editor } = useHtmlEditor();
  const { state, toggle } = useVoiceInput(
    (text) => {
      if (!editor) return;
      // A space between the words already there and the dictated ones
      const { from } = editor.state.selection;
      const before = from > 1 ? editor.state.doc.textBetween(from - 1, from, " ", " ") : "";
      const lead = before && !/\s/.test(before) ? " " : "";
      editor.chain().focus().insertContent(`${lead}${text} `).run();
    },
    (message) => toast.error(message),
  );

  if (!enabled || !editor) return null;

  const label = state === "recording" ? "Stop and insert text" : state === "transcribing" ? "Turning speech into text…" : "Dictate";
  return (
    <ToolButton
      label={label}
      active={state === "recording"}
      disabled={state === "transcribing"}
      onClick={() => void toggle()}
      className={state === "recording" ? "text-red-500 hover:text-red-500" : undefined}
    >
      {state === "transcribing" ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : state === "recording" ? (
        <Square className="h-3.5 w-3.5 animate-pulse fill-current" />
      ) : (
        <Mic className="h-4 w-4" />
      )}
    </ToolButton>
  );
}
