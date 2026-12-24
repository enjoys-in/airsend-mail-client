/**
 * Writing help for the composer, run by the browser's built-in, on-device AI (Chrome's Prompt,
 * Rewriter, Writer, Proofreader, Translator and Language Detector APIs). Nothing leaves the
 * device and no API key or paid provider is involved; where the browser has none of these
 * APIs the AI tools say so instead of working.
 *
 * Each action prefers the task-specific API and falls back to the general Prompt API.
 */

export type AiTone = "formal" | "friendly" | "concise";
export type AiAction =
  | { kind: "improve" }
  | { kind: "fix" }
  | { kind: "shorten" }
  | { kind: "expand" }
  | { kind: "tone"; tone: AiTone }
  | { kind: "translate"; language: string }
  | { kind: "reply"; thread: string; instructions?: string }
  | { kind: "prompt"; prompt: string; thread?: string };

export interface AiRequest {
  action: AiAction;
  /** The text to work on (selection or whole draft); empty for reply/prompt without a draft. */
  text: string;
}

export type AiAvailability = "available" | "downloadable" | "unavailable";

export interface AiProgress {
  /** 0..1 while the on-device model downloads. */
  download?: number;
}

export const AI_LANGUAGES: { code: string; name: string }[] = [
  { code: "en", name: "English" },
  { code: "es", name: "Spanish" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "it", name: "Italian" },
  { code: "pt", name: "Portuguese" },
  { code: "nl", name: "Dutch" },
  { code: "hi", name: "Hindi" },
  { code: "bn", name: "Bengali" },
  { code: "ar", name: "Arabic" },
  { code: "tr", name: "Turkish" },
  { code: "ru", name: "Russian" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
  { code: "zh", name: "Chinese" },
];
const languageName = (code: string) => AI_LANGUAGES.find((l) => l.code === code)?.name ?? code;

/* The browser APIs are new and not in TypeScript's DOM types: the parts used here. */
type Availability = "unavailable" | "downloadable" | "downloading" | "available";
interface Monitor {
  addEventListener(type: "downloadprogress", cb: (e: { loaded: number }) => void): void;
}
interface CreateOptions {
  signal?: AbortSignal;
  monitor?: (m: Monitor) => void;
  [key: string]: unknown;
}
interface Factory<T> {
  availability(options?: Record<string, unknown>): Promise<Availability>;
  create(options?: CreateOptions): Promise<T>;
}
interface Destroyable {
  destroy?: () => void;
}
interface LanguageModelSession extends Destroyable {
  prompt(input: string, opts?: { signal?: AbortSignal }): Promise<string>;
  promptStreaming?(input: string, opts?: { signal?: AbortSignal }): ReadableStream<string>;
}
interface RewriterSession extends Destroyable {
  rewrite(input: string, opts?: { context?: string; signal?: AbortSignal }): Promise<string>;
  rewriteStreaming?(input: string, opts?: { context?: string; signal?: AbortSignal }): ReadableStream<string>;
}
interface WriterSession extends Destroyable {
  write(input: string, opts?: { context?: string; signal?: AbortSignal }): Promise<string>;
  writeStreaming?(input: string, opts?: { context?: string; signal?: AbortSignal }): ReadableStream<string>;
}
interface ProofreaderSession extends Destroyable {
  proofread(input: string, opts?: { signal?: AbortSignal }): Promise<{ correctedInput?: string; corrected?: string }>;
}
interface TranslatorSession extends Destroyable {
  translate(input: string, opts?: { signal?: AbortSignal }): Promise<string>;
  translateStreaming?(input: string, opts?: { signal?: AbortSignal }): ReadableStream<string>;
}
interface DetectorSession extends Destroyable {
  detect(input: string): Promise<{ detectedLanguage: string; confidence: number }[]>;
}

const api = <T>(name: string): Factory<T> | null => {
  if (typeof self === "undefined") return null;
  const f = (self as unknown as Record<string, unknown>)[name];
  return f && typeof (f as Factory<T>).create === "function" && typeof (f as Factory<T>).availability === "function" ? (f as Factory<T>) : null;
};

const LM = () => api<LanguageModelSession>("LanguageModel");
const RW = () => api<RewriterSession>("Rewriter");
const WR = () => api<WriterSession>("Writer");
const PR = () => api<ProofreaderSession>("Proofreader");
const TR = () => api<TranslatorSession>("Translator");
const LD = () => api<DetectorSession>("LanguageDetector");

const TEXT_IO = { expectedInputs: [{ type: "text", languages: ["en"] }], expectedOutputs: [{ type: "text", languages: ["en"] }] };

async function usable<T>(factory: Factory<T> | null, options?: Record<string, unknown>): Promise<boolean> {
  if (!factory) return false;
  try {
    const a = await factory.availability(options);
    return a !== "unavailable";
  } catch {
    return false;
  }
}

/** Whether this browser can run the AI tools (they may still need a one-time model download). */
export async function aiAvailability(): Promise<AiAvailability> {
  const checks: [Factory<unknown> | null, Record<string, unknown> | undefined][] = [
    [LM(), TEXT_IO],
    [RW(), undefined],
    [WR(), undefined],
  ];
  let downloadable = false;
  for (const [factory, options] of checks) {
    if (!factory) continue;
    try {
      const a = await factory.availability(options);
      if (a === "available") return "available";
      if (a === "downloadable" || a === "downloading") downloadable = true;
    } catch {
      /* try the next one */
    }
  }
  return downloadable ? "downloadable" : "unavailable";
}

async function open<T extends Destroyable>(factory: Factory<T>, options: Record<string, unknown>, signal: AbortSignal, onProgress?: (p: AiProgress) => void): Promise<T> {
  return factory.create({
    ...options,
    signal,
    monitor: (m) => m.addEventListener("downloadprogress", (e) => onProgress?.({ download: e.loaded })),
  });
}

/** Reads a stream of text chunks; works whether the browser sends deltas or the text so far. */
async function drain(stream: ReadableStream<string>, onText?: (text: string) => void): Promise<string> {
  const reader = stream.getReader();
  let text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (!value) continue;
    text = value.startsWith(text) && text.length > 0 ? value : text + value;
    onText?.(text);
  }
  return text;
}

const PLAIN = "Answer with the email text only: no preamble, no quotes around it, no Markdown.";
const instructionFor = (action: AiAction): string => {
  switch (action.kind) {
    case "improve":
      return "Improve the writing of this email text: clearer, better flow, same meaning, same language, same length roughly.";
    case "fix":
      return "Fix spelling, grammar and punctuation in this email text. Change nothing else; keep the wording and language.";
    case "shorten":
      return "Make this email text shorter while keeping every important point, in the same language.";
    case "expand":
      return "Expand this email text with a little more detail and context, keeping its meaning and language.";
    case "tone":
      return action.tone === "formal"
        ? "Rewrite this email text in a formal, professional tone, in the same language."
        : action.tone === "friendly"
          ? "Rewrite this email text in a warm, friendly tone, in the same language."
          : "Rewrite this email text to be concise and direct, in the same language.";
    case "translate":
      return `Translate this email text into ${languageName(action.language)}. Keep names, numbers and formatting of lines.`;
    case "reply":
      return `Write a reply to the email thread below${action.instructions ? `, following these instructions: ${action.instructions}` : ""}. Write only the reply body (greeting, message, sign-off without a name).`;
    case "prompt":
      return action.prompt;
  }
};

async function viaPrompt(req: AiRequest, signal: AbortSignal, onText?: (t: string) => void, onProgress?: (p: AiProgress) => void): Promise<string> {
  const factory = LM();
  if (!factory || !(await usable(factory, TEXT_IO))) throw new AiUnavailableError();
  const session = await open(factory, {
    ...TEXT_IO,
    initialPrompts: [{ role: "system", content: `You help write emails. ${PLAIN}` }],
  }, signal, onProgress);
  try {
    const { action, text } = req;
    const thread = action.kind === "reply" ? action.thread : action.kind === "prompt" ? action.thread : undefined;
    const parts = [instructionFor(action)];
    if (thread) parts.push(`Email thread:\n"""\n${thread.slice(0, 6000)}\n"""`);
    if (text) parts.push(`${action.kind === "prompt" || action.kind === "reply" ? "Current draft" : "Text"}:\n"""\n${text}\n"""`);
    const input = parts.join("\n\n");
    if (session.promptStreaming) return await drain(session.promptStreaming(input, { signal }), onText);
    return await session.prompt(input, { signal });
  } finally {
    session.destroy?.();
  }
}

export class AiUnavailableError extends Error {
  constructor() {
    super("AI writing is not available in this browser. It runs on-device and needs a browser with built-in AI, such as a recent Chrome on desktop.");
  }
}

/** Runs an AI action and returns the new text. `onText` receives the text so far while it streams. */
export async function runAi(
  req: AiRequest,
  { signal, onText, onProgress }: { signal: AbortSignal; onText?: (text: string) => void; onProgress?: (p: AiProgress) => void }
): Promise<string> {
  const { action, text } = req;
  const finish = (s: string) => s.replace(/^\s*["“]|["”]\s*$/g, "").trim();

  try {
    // Task-specific APIs first: they are smaller and faster than the general model.
    if (action.kind === "fix") {
      const pr = PR();
      if (pr && (await usable(pr, { expectedInputLanguages: ["en"] }))) {
        const s = await open(pr, { expectedInputLanguages: ["en"] }, signal, onProgress);
        try {
          const out = await s.proofread(text, { signal });
          const corrected = out.correctedInput ?? out.corrected ?? text;
          onText?.(corrected);
          return finish(corrected);
        } finally {
          s.destroy?.();
        }
      }
    }

    if (action.kind === "translate") {
      const tr = TR();
      if (tr) {
        let source = "en";
        const ld = LD();
        if (ld && (await usable(ld))) {
          const d = await open(ld, {}, signal, onProgress);
          try {
            source = (await d.detect(text))[0]?.detectedLanguage || "en";
          } finally {
            d.destroy?.();
          }
        }
        const pair = { sourceLanguage: source, targetLanguage: action.language };
        if (source !== action.language && (await usable(tr, pair))) {
          const t = await open(tr, pair, signal, onProgress);
          try {
            if (t.translateStreaming) return finish(await drain(t.translateStreaming(text, { signal }), onText));
            const out = await t.translate(text, { signal });
            onText?.(out);
            return finish(out);
          } finally {
            t.destroy?.();
          }
        }
      }
    }

    if (["improve", "shorten", "expand", "tone", "fix"].includes(action.kind)) {
      const rw = RW();
      if (rw && (await usable(rw))) {
        const options: Record<string, unknown> = { format: "plain-text", sharedContext: "An email being written in a mail client." };
        if (action.kind === "shorten") options.length = "shorter";
        if (action.kind === "expand") options.length = "longer";
        if (action.kind === "tone") {
          if (action.tone === "formal") options.tone = "more-formal";
          if (action.tone === "friendly") options.tone = "more-casual";
          if (action.tone === "concise") options.length = "shorter";
        }
        const s = await open(rw, options, signal, onProgress);
        try {
          const context = instructionFor(action);
          if (s.rewriteStreaming) return finish(await drain(s.rewriteStreaming(text, { context, signal }), onText));
          const out = await s.rewrite(text, { context, signal });
          onText?.(out);
          return finish(out);
        } finally {
          s.destroy?.();
        }
      }
    }

    if (action.kind === "reply" || action.kind === "prompt") {
      const wr = WR();
      if (wr && !LM() && (await usable(wr))) {
        const s = await open(wr, { format: "plain-text", tone: "neutral", length: "medium", sharedContext: "Emails written in a mail client." }, signal, onProgress);
        try {
          const thread = action.thread;
          const context = [thread ? `Email thread:\n${thread.slice(0, 6000)}` : "", text ? `Current draft:\n${text}` : ""].filter(Boolean).join("\n\n");
          const task = instructionFor(action);
          if (s.writeStreaming) return finish(await drain(s.writeStreaming(task, { context, signal }), onText));
          const out = await s.write(task, { context, signal });
          onText?.(out);
          return finish(out);
        } finally {
          s.destroy?.();
        }
      }
    }

    return finish(await viaPrompt(req, signal, onText, onProgress));
  } catch (e) {
    if (e instanceof AiUnavailableError) throw e;
    if ((e as Error)?.name === "AbortError") throw e;
    if ((e as Error)?.name === "NotAllowedError") throw new Error("The browser needs a click to start downloading its AI model. Try again.");
    if ((e as Error)?.name === "QuotaExceededError") throw new Error("The text is too long for the on-device AI. Select a shorter part.");
    throw e instanceof Error ? e : new Error(String(e));
  }
}
