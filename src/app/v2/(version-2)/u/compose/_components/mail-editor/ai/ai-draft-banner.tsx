"use client";

import React from "react";
import { useEditorState } from "@tiptap/react";
import { Check, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AI_DRAFT_MARK } from "@/lib/mail/editor/email-serializer";
import { useOptionalHtmlEditor } from "../mail-editor";
import { AiPanelSlot } from "./ai-assistant";

/** Shown while the message holds AI text the writer has not accepted yet. Also hosts the AI panel. */
export function AiDraftBanner() {
  const ctx = useOptionalHtmlEditor();
  const editor = ctx?.editor ?? null;
  const pending = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) return false;
      let found = false;
      e.state.doc.descendants((node) => {
        if (found) return false;
        if (node.isText && node.marks.some((m) => m.type.name === AI_DRAFT_MARK)) found = true;
        return !found;
      });
      return found;
    },
  });

  return (
    <>
      <AiPanelSlot />
      {pending && editor && (
        <div className="mx-3 mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-violet-500/30 bg-violet-500/[0.06] px-2.5 py-1.5 text-xs">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-violet-500" />
          <span className="min-w-0 flex-1 text-foreground/90">AI-written text is highlighted. Review it, then accept it as yours.</span>
          <Button type="button" size="sm" className="h-6 gap-1 px-2 text-[11px]" onClick={() => editor.chain().focus().acceptAllAiDrafts().run()}>
            <Check className="h-3 w-3" /> Accept all
          </Button>
          <Button type="button" size="sm" variant="ghost" className="h-6 gap-1 px-2 text-[11px]" onClick={() => editor.chain().focus().rejectAllAiDrafts().run()}>
            <X className="h-3 w-3" /> Remove
          </Button>
        </div>
      )}
    </>
  );
}
