"use client";

import { useRef } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import { toast } from "sonner";
import { useVoiceEnabled } from "@/store/voice";
import { useVoiceInput } from "@/lib/voice/use-voice-input";
import { VoiceCaption } from "@/components/voice/voice-caption";
import { useHtmlEditor } from "./mail-editor";
import { ToolButton } from "./toolbar-parts";

/**
 * Dictation (lib/voice): click and speak, and the words are written into the mail as they are understood, at the
 * cursor; click again and the final text replaces them. Shown only once the user has turned voice on in Settings
 * (the speech model is on this device).
 *
 * The live text is kept out of the undo history; the final text goes in as one step, so Undo takes the whole
 * dictation back.
 */
export function DictationButton() {
  const enabled = useVoiceEnabled();
  const { editor } = useHtmlEditor();
  // Where the dictation goes and how long its live text is now
  const live = useRef<{ from: number; len: number; lead: string; off?: boolean } | null>(null);

  /** Replaces the live text (outside the undo history); an empty text removes it. */
  const writeLive = (text: string) => {
    const range = live.current;
    if (!editor || !range || (range.off && text)) return;
    const { state } = editor;
    const to = Math.min(range.from + range.len, state.doc.content.size);
    const value = text ? `${range.lead}${text}` : "";
    try {
      const tr = state.tr;
      if (value) tr.replaceWith(range.from, to, state.schema.text(value));
      else if (to > range.from) tr.delete(range.from, to);
      tr.setMeta("addToHistory", false);
      editor.view.dispatch(tr);
      range.len = value.length;
    } catch {
      // No text can go there (e.g. beside a table): no live text; the caption shows it, the final text goes in after
      range.off = true;
    }
  };

  const { state, partial, level, toggle } = useVoiceInput({
    onStart: () => {
      if (!editor) return;
      // At the cursor (after the selection, if any), a space after words already there
      const at = editor.state.selection.to;
      const before = at > 1 ? editor.state.doc.textBetween(at - 1, at, " ", " ") : "";
      live.current = { from: at, len: 0, lead: before && !/\s/.test(before) ? " " : "" };
    },
    onPartial: (text) => writeLive(text),
    onText: (text) => {
      const range = live.current;
      if (!editor || !range) return;
      writeLive("");
      const value = `${range.lead}${text} `;
      editor
        .chain()
        .insertContentAt(range.from, { type: "text", text: value })
        .setTextSelection(range.from + value.length)
        .focus()
        .run();
      live.current = null;
    },
    onAbort: () => {
      writeLive("");
      live.current = null;
    },
    onError: (message) => toast.error(message),
  });

  if (!enabled || !editor) return null;

  const label = state === "recording" ? "Stop dictating" : state === "transcribing" ? "Writing it down…" : "Dictate";
  return (
    <>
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
      <VoiceCaption state={state} partial={partial} level={level} hint="Writing into your email · click ■ when done" />
    </>
  );
}
