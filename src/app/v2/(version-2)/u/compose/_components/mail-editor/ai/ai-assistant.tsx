"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { JSONContent } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/react";
import { Check, ChevronDown, CornerDownLeft, Loader2, RefreshCw, Replace, Send, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AI_DRAFT_MARK, RAW_BLOCK_NODE } from "@/lib/mail/editor/email-serializer";
import { cn } from "@/lib/utils";
import { useOptionalHtmlEditor } from "../mail-editor";
import { Tip } from "../toolbar-parts";
import { AI_LANGUAGES, AiServiceError, disabledMessage, getAiStatus, runAi, type AiAction, type AiStatus } from "./ai-backend";

type Target = { kind: "selection" | "draft"; from: number; to: number };

interface AiRun {
  action: AiAction;
  label: string;
  target: Target;
  original: string;
  status: "running" | "done" | "error";
  result: string;
  error?: string;
  /** The answer hit the length cap. */
  truncated?: boolean;
}

interface AiAssistantValue {
  /** False when the server has no AI (the tools are hidden). */
  allowed: boolean;
  /** Why AI is refused for this account / mailbox (guest, organisation policy), shown instead of the tools. */
  blocked: string | null;
  run: AiRun | null;
  /** Panel to type a request ("Ask AI"). */
  prompting: boolean;
  setPrompting: (v: boolean) => void;
  start: (action: AiAction, label: string) => void;
  hasSelection: () => boolean;
  hasThread: () => boolean;
  /** Element the suggestion panel renders into (see AiPanelSlot). */
  setSlot: (el: HTMLElement | null) => void;
}

const AiContext = createContext<AiAssistantValue | null>(null);
export const useAiAssistant = () => useContext(AiContext);

const leafText = (node: PMNode) =>
  node.type.name === "hardBreak" ? "\n" : node.type.name === "mention" ? `@${node.attrs.label ?? node.attrs.id}` : node.type.name === "emoji" ? "" : "";

/** The writer's part of the document: everything before the quote / signature blocks. */
function bodyRange(editor: Editor): { from: number; to: number } {
  let end = editor.state.doc.content.size;
  editor.state.doc.forEach((node, offset) => {
    if (node.type.name === RAW_BLOCK_NODE && offset < end) end = offset;
  });
  return { from: 0, to: end };
}

function textOf(editor: Editor, from: number, to: number) {
  return editor.state.doc.textBetween(from, to, "\n\n", leafText).trim();
}

/** AI text → editor content: paragraphs on blank lines, line breaks inside them. */
function toContent(text: string, marked: boolean): JSONContent[] {
  const marks = marked ? [{ type: AI_DRAFT_MARK }] : undefined;
  return text
    .replace(/\r\n/g, "\n")
    .trim()
    .split(/\n{2,}/)
    .map((para) => ({
      type: "paragraph",
      content: para.split("\n").flatMap((line, i) => [
        ...(i > 0 ? [{ type: "hardBreak" }] : []),
        ...(line ? [{ type: "text", text: line, ...(marks ? { marks } : {}) }] : []),
      ]),
    }));
}

export function AiAssistantProvider({ children }: { children: React.ReactNode }) {
  const ctx = useOptionalHtmlEditor();
  const editor = ctx?.editor ?? null;
  const [status, setStatus] = useState<AiStatus | null>(null);
  const allowed = status ? status.enabled || status.reason !== "AI_DISABLED" : false;
  const blocked = status && !status.enabled && status.reason !== "AI_DISABLED" ? disabledMessage(status.reason) : null;
  const [run, setRun] = useState<AiRun | null>(null);
  const [prompting, setPrompting] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const targetRef = useRef<Target | null>(null);

  useEffect(() => {
    let cancelled = false;
    getAiStatus().then((st) => !cancelled && setStatus(st));
    return () => {
      cancelled = true;
    };
    // The answer depends on the active mailbox (shared mailboxes need send-as).
  }, [ctx?.accountEmail]);

  // Keep the target range in place while the writer keeps typing.
  useEffect(() => {
    if (!editor || !run) return;
    const onTr = ({ transaction }: { transaction: import("@tiptap/pm/state").Transaction }) => {
      const t = targetRef.current;
      if (!t || !transaction.docChanged) return;
      targetRef.current = { ...t, from: transaction.mapping.map(t.from, -1), to: transaction.mapping.map(t.to, 1) };
    };
    editor.on("transaction", onTr);
    return () => {
      editor.off("transaction", onTr);
    };
  }, [editor, run]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const start = useCallback(
    (action: AiAction, label: string) => {
      if (!editor || !allowed || blocked) return;
      if (action.kind === "reply" && !action.thread) action = { ...action, thread: ctx?.getQuoteText() ?? "" };
      abortRef.current?.abort();
      const { from, to, empty } = editor.state.selection;
      const selected = !empty && action.kind !== "reply" ? textOf(editor, from, to) : "";
      const target: Target = selected ? { kind: "selection", from, to } : { kind: "draft", ...bodyRange(editor) };
      const original = selected || textOf(editor, target.from, target.to);
      if (!original && action.kind !== "reply" && action.kind !== "prompt") return;
      targetRef.current = target;
      setPrompting(false);
      const next: AiRun = { action, label, target, original, status: "running", result: "" };
      setRun(next);
      const abort = new AbortController();
      abortRef.current = abort;
      runAi(
        { action, text: original, scope: target.kind },
        {
          signal: abort.signal,
          limits: status?.limits,
          onText: (t) => !abort.signal.aborted && setRun((r) => (r ? { ...r, result: t } : r)),
        }
      )
        .then(({ text, truncated }) => {
          if (abort.signal.aborted) return;
          setRun((r) => (r ? { ...r, status: text ? "done" : "error", result: text, truncated, error: text ? undefined : "The AI returned nothing. Try again." } : r));
        })
        .catch((e: Error) => {
          if (abort.signal.aborted || e?.name === "AbortError") return;
          if (e instanceof AiServiceError && e.disablesAi) setStatus((st) => ({ limits: st?.limits ?? { text_max: 20000, thread_max: 12000, prompt_max: 1000 }, enabled: false, reason: e.code as AiStatus["reason"] }));
          // Partial text from a stream that ended in an error is not offered.
          setRun((r) => (r ? { ...r, status: "error", result: "", error: e.message || "The AI request failed." } : r));
        });
    },
    [editor, allowed, blocked, ctx, status?.limits]
  );

  const value = useMemo<AiAssistantValue>(
    () => ({
      allowed,
      blocked,
      run,
      prompting,
      setPrompting,
      start,
      hasSelection: () => !!editor && !editor.state.selection.empty,
      hasThread: () => !!ctx?.getQuoteText().trim(),
      setSlot,
    }),
    [allowed, blocked, run, prompting, start, editor, ctx]
  );

  const discard = useCallback(() => {
    abortRef.current?.abort();
    setRun(null);
    targetRef.current = null;
    editor?.commands.focus();
  }, [editor]);

  const apply = useCallback(
    (how: "accept" | "replace" | "below") => {
      if (!editor || !run || !run.result) return;
      const t = targetRef.current ?? run.target;
      const content = toContent(run.result, how !== "accept");
      const single = content.length === 1 ? (content[0].content ?? []) : null;
      const { doc } = editor.state;
      const from = Math.min(t.from, doc.content.size);
      const to = Math.min(t.to, doc.content.size);
      const chain = editor.chain().focus();
      if (how === "below") {
        // After the block the target ends in (or at the end of the writer's text).
        const $to = doc.resolve(to);
        const at = t.kind === "selection" && $to.depth > 0 ? $to.after(1) : to;
        chain.insertContentAt(at, content).run();
      } else if (t.kind === "selection" && single && doc.resolve(from).sameParent(doc.resolve(to))) {
        chain.insertContentAt({ from, to }, single).run();
      } else {
        chain.insertContentAt({ from, to }, content).run();
      }
      setRun(null);
      targetRef.current = null;
    },
    [editor, run]
  );

  return (
    <AiContext.Provider value={value}>
      {children}
      {allowed && slot && (run || prompting) &&
        createPortal(
          run ? <AiPreview run={run} onDiscard={discard} onApply={apply} onRetry={() => start(run.action, run.label)} /> : <AiPromptPanel />,
          slot
        )}
    </AiContext.Provider>
  );
}

/** Where the suggestion panel appears (inside the editor box, under the toolbar). */
export function AiPanelSlot() {
  const ai = useAiAssistant();
  const setSlot = ai?.setSlot;
  const ref = useCallback((el: HTMLDivElement | null) => setSlot?.(el), [setSlot]);
  return <div ref={ref} />;
}

function AiPreview({ run, onDiscard, onApply, onRetry }: { run: AiRun; onDiscard: () => void; onApply: (how: "accept" | "replace" | "below") => void; onRetry: () => void }) {
  const [showOriginal, setShowOriginal] = useState(false);
  const busy = run.status === "running";
  return (
    <div className="mx-3 my-2 overflow-hidden rounded-xl border border-violet-500/30 bg-violet-500/[0.04] shadow-xs" role="region" aria-label="AI suggestion">
      <div className="flex items-center justify-between gap-2 border-b border-violet-500/20 px-3 py-1.5">
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-foreground">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-violet-500" />
          <span className="truncate">{run.label}</span>
          <span className="shrink-0 rounded-full bg-violet-500/15 px-1.5 py-px text-[10px] font-medium text-violet-700 dark:text-violet-300">
            AI suggestion · {run.target.kind === "selection" ? "selection" : "whole draft"}
          </span>
        </span>
        <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={onDiscard} aria-label="Discard">
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="max-h-56 overflow-y-auto px-3 py-2 text-[13px] leading-relaxed">
        {run.status === "error" ? (
          <p className="text-xs text-destructive">{run.error}</p>
        ) : run.result ? (
          <p className="whitespace-pre-wrap text-foreground/90">
            {run.result}
            {busy && <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-sm bg-violet-500 align-middle" />}
          </p>
        ) : (
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Writing…
          </p>
        )}
        {run.truncated && <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">The answer was cut off at the length limit.</p>}
        {run.original && (
          <div className="mt-2">
            <button type="button" onClick={() => setShowOriginal((v) => !v)} className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground">
              <ChevronDown className={cn("h-3 w-3 transition-transform", showOriginal && "rotate-180")} /> Original
            </button>
            {showOriginal && <p className="mt-1 whitespace-pre-wrap rounded-md bg-muted/60 p-2 text-xs text-muted-foreground">{run.original}</p>}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-violet-500/20 px-3 py-1.5">
        <Tip label="Use it as your own text">
          <Button type="button" size="sm" className="h-7 gap-1.5 text-xs" disabled={busy || !run.result} onClick={() => onApply("accept")}>
            <Check className="h-3.5 w-3.5" /> Accept
          </Button>
        </Tip>
        <Tip label="Put it in place of the original, marked as AI text until you accept it">
          <Button type="button" size="sm" variant="outline" className="h-7 gap-1.5 text-xs" disabled={busy || !run.result} onClick={() => onApply("replace")}>
            <Replace className="h-3.5 w-3.5" /> Replace
          </Button>
        </Tip>
        <Tip label="Add it after the original, marked as AI text until you accept it">
          <Button type="button" size="sm" variant="outline" className="h-7 gap-1.5 text-xs" disabled={busy || !run.result} onClick={() => onApply("below")}>
            <CornerDownLeft className="h-3.5 w-3.5" /> Insert below
          </Button>
        </Tip>
        <Button type="button" size="sm" variant="ghost" className="h-7 gap-1.5 text-xs" disabled={busy} onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </Button>
        <Button type="button" size="sm" variant="ghost" className="ml-auto h-7 text-xs" onClick={onDiscard}>
          Discard
        </Button>
      </div>
    </div>
  );
}

function AiPromptPanel() {
  const ai = useAiAssistant();
  const ctx = useOptionalHtmlEditor();
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => ref.current?.focus(), []);
  if (!ai || !ctx) return null;
  const submit = () => {
    const prompt = text.trim();
    if (!prompt) return;
    const thread = ctx.getQuoteText();
    ai.start({ kind: "prompt", prompt, thread: thread || undefined }, "Ask AI");
  };
  return (
    <div className="mx-3 my-2 rounded-xl border border-violet-500/30 bg-violet-500/[0.04] p-2 shadow-xs">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold">
          <Sparkles className="h-3.5 w-3.5 text-violet-500" /> Write with AI
        </span>
        <Button type="button" variant="ghost" size="icon" className="h-6 w-6" aria-label="Close" onClick={() => ai.setPrompting(false)}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
      <div className="flex items-end gap-2 rounded-lg border border-border/80 bg-background p-2 focus-within:border-primary/50">
        <textarea
          ref={ref}
          value={text}
          maxLength={1000}
          rows={2}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
            if (e.key === "Escape") ai.setPrompting(false);
          }}
          placeholder={ctx.getQuoteText() ? "e.g. Accept the invitation and suggest Thursday" : "e.g. Ask the team for their availability next week"}
          className="max-h-28 min-h-[36px] flex-1 resize-none bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/60 sm:text-sm"
        />
        <Button type="button" size="icon" className="h-7 w-7 shrink-0" disabled={!text.trim()} onClick={submit} aria-label="Ask">
          <Send className="h-3.5 w-3.5" />
        </Button>
      </div>
      <p className="mt-1 px-1 text-[10px] text-muted-foreground/80">
        Enter to ask · Shift+Enter for a new line · You review the result before anything changes.
      </p>
    </div>
  );
}

export { AI_LANGUAGES };
