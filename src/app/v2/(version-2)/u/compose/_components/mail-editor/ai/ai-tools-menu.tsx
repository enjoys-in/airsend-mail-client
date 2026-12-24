"use client";

import React, { useState } from "react";
import { ArrowLeft, ChevronDown, ChevronRight, Languages, MessageSquareReply, Minimize2, Maximize2, PenLine, SpellCheck, Sparkles, Wand2, Smile, Briefcase, Scissors } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useAiAssistant } from "./ai-assistant";
import { AI_LANGUAGES, type AiAction } from "./ai-backend";
import { Tip, ToolButton } from "../toolbar-parts";

interface Entry {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  action: AiAction;
}

const EDITS: Entry[] = [
  { id: "improve", label: "Improve writing", icon: Wand2, action: { kind: "improve" } },
  { id: "fix", label: "Fix spelling & grammar", icon: SpellCheck, action: { kind: "fix" } },
  { id: "shorten", label: "Make shorter", icon: Minimize2, action: { kind: "shorten" } },
  { id: "expand", label: "Make longer", icon: Maximize2, action: { kind: "expand" } },
];
const TONES: Entry[] = [
  { id: "formal", label: "Formal", icon: Briefcase, action: { kind: "tone", tone: "formal" } },
  { id: "friendly", label: "Friendly", icon: Smile, action: { kind: "tone", tone: "friendly" } },
  { id: "concise", label: "Concise", icon: Scissors, action: { kind: "tone", tone: "concise" } },
];

const unavailableText =
  "AI writing runs on this device and needs a browser with built-in AI (a recent desktop Chrome). It is not available in this browser.";

/** "AI" menu at the end of the toolbar: acts on the selection, or the whole draft when nothing is selected. */
export function AiToolsMenu() {
  const ai = useAiAssistant();
  const [scope, setScope] = useState<"selection" | "draft">("draft");
  if (!ai?.allowed) return null;
  const unavailable = ai.availability === "unavailable";
  const hasThread = ai.hasThread();
  const scoped = (label: string) => `${label}${scope === "selection" ? "" : " (whole draft)"}`;

  return (
    <DropdownMenu onOpenChange={(open) => open && setScope(ai.hasSelection() ? "selection" : "draft")}>
      <Tip label="AI writing tools">
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            className="flex h-[30px] shrink-0 items-center gap-1 rounded-md px-2 text-xs font-semibold text-violet-600 hover:bg-violet-500/10 dark:text-violet-300"
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="end" className="w-64" onCloseAutoFocus={(e) => e.preventDefault()}>
        {unavailable ? (
          <p className="px-2 py-2 text-xs text-muted-foreground">{unavailableText}</p>
        ) : (
          <>
            <DropdownMenuLabel className="text-[11px] font-medium text-muted-foreground">
              {scope === "selection" ? "On the selected text" : "On the whole draft (select text to narrow it)"}
            </DropdownMenuLabel>
            {EDITS.map((e) => (
              <DropdownMenuItem key={e.id} className="gap-2 text-xs" onClick={() => ai.start(e.action, scoped(e.label))}>
                <e.icon className="h-4 w-4 text-violet-500" /> {e.label}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="gap-2 text-xs">
                <PenLine className="h-4 w-4 text-violet-500" /> Change tone
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-40">
                {TONES.map((e) => (
                  <DropdownMenuItem key={e.id} className="gap-2 text-xs" onClick={() => ai.start(e.action, scoped(`Tone: ${e.label}`))}>
                    <e.icon className="h-4 w-4" /> {e.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="gap-2 text-xs">
                <Languages className="h-4 w-4 text-violet-500" /> Translate
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="max-h-72 w-44 overflow-y-auto">
                {AI_LANGUAGES.map((l) => (
                  <DropdownMenuItem key={l.code} className="text-xs" onClick={() => ai.start({ kind: "translate", language: l.code }, scoped(`Translate to ${l.name}`))}>
                    {l.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="gap-2 text-xs"
              disabled={!hasThread}
              onClick={() => ai.start({ kind: "reply", thread: "" }, "Draft a reply")}
            >
              <MessageSquareReply className="h-4 w-4 text-violet-500" />
              <span className="flex flex-col">
                Draft a reply from this thread
                {!hasThread && <span className="text-[10px] text-muted-foreground">Only when replying or forwarding</span>}
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2 text-xs" onClick={() => ai.setPrompting(true)}>
              <Sparkles className="h-4 w-4 text-violet-500" /> Ask AI…
            </DropdownMenuItem>
            {ai.availability === "downloadable" && (
              <p className="px-2 pb-1 pt-1.5 text-[10px] text-muted-foreground">The first use downloads the browser&apos;s on-device model.</p>
            )}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** AI actions inside the selection bubble (inline: a dropdown would close the bubble). */
export function AiBubbleList({ onBack }: { onBack: () => void }) {
  const ai = useAiAssistant();
  const [sub, setSub] = useState<null | "tone" | "translate">(null);
  if (!ai?.allowed) return null;
  if (ai.availability === "unavailable") {
    return (
      <div className="w-64 p-2 text-xs text-muted-foreground">
        <BackRow onBack={onBack} label="AI" />
        {unavailableText}
      </div>
    );
  }
  const item = (e: Entry, label = e.label) => (
    <button
      key={e.id}
      type="button"
      onMouseDown={(ev) => ev.preventDefault()}
      onClick={() => ai.start(e.action, label)}
      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent"
    >
      <e.icon className="h-3.5 w-3.5 text-violet-500" /> {e.label}
    </button>
  );
  return (
    <div className="max-h-72 w-56 overflow-y-auto p-1">
      {sub === null ? (
        <>
          <BackRow onBack={onBack} label="AI on selection" />
          {EDITS.map((e) => item(e))}
          {(["tone", "translate"] as const).map((k) => (
            <button key={k} type="button" onMouseDown={(ev) => ev.preventDefault()} onClick={() => setSub(k)} className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent">
              <span className="flex items-center gap-2">
                {k === "tone" ? <PenLine className="h-3.5 w-3.5 text-violet-500" /> : <Languages className="h-3.5 w-3.5 text-violet-500" />}
                {k === "tone" ? "Change tone" : "Translate"}
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </button>
          ))}
        </>
      ) : sub === "tone" ? (
        <>
          <BackRow onBack={() => setSub(null)} label="Tone" />
          {TONES.map((e) => item(e, `Tone: ${e.label}`))}
        </>
      ) : (
        <>
          <BackRow onBack={() => setSub(null)} label="Translate to" />
          {AI_LANGUAGES.map((l) =>
            item({ id: l.code, label: l.name, icon: Languages, action: { kind: "translate", language: l.code } }, `Translate to ${l.name}`)
          )}
        </>
      )}
    </div>
  );
}

function BackRow({ onBack, label }: { onBack: () => void; label: string }) {
  return (
    <div className="mb-0.5 flex items-center gap-1 px-0.5">
      <ToolButton label="Back" onClick={onBack} className="h-6 min-w-6">
        <ArrowLeft className="h-3.5 w-3.5" />
      </ToolButton>
      <span className="text-[11px] font-semibold text-muted-foreground">{label}</span>
    </div>
  );
}

/** Opens the bubble's AI list. */
export function AiBubbleButton({ onClick }: { onClick: () => void }) {
  const ai = useAiAssistant();
  if (!ai?.allowed) return null;
  return (
    <ToolButton label="AI writing tools" onClick={onClick} className="gap-1 text-violet-600 dark:text-violet-300">
      <Sparkles className="h-3.5 w-3.5" />
      <span className="text-[11px] font-semibold">AI</span>
    </ToolButton>
  );
}

/** "Ask AI" in the compose footer: opens the request box above the message. */
export function AiPromptButton({ className }: { className?: string }) {
  const ai = useAiAssistant();
  if (!ai?.allowed) return null;
  const unavailable = ai.availability === "unavailable";
  return (
    <Tip label={unavailable ? "Needs a browser with built-in AI (recent desktop Chrome)" : "Write or rework the message with AI"}>
      <button
        type="button"
        disabled={unavailable}
        onClick={() => ai.setPrompting(!ai.prompting)}
        className={cn(
          "group inline-flex h-8 cursor-pointer select-none items-center gap-1.5 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 px-3 text-xs font-medium text-white shadow-xs transition-all duration-200 hover:from-violet-500 hover:to-indigo-500 hover:shadow-md active:scale-98 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
      >
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-white/90" />
        <span className="font-semibold tracking-tight">Ask AI</span>
        <Wand2 className="h-3.5 w-3.5 shrink-0 text-white/80 transition-transform duration-200 group-hover:rotate-12" />
      </button>
    </Tip>
  );
}
