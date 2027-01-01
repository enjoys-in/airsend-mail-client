"use client";

// ============================================================================
// A new mail merge, in four steps: the recipient list (CSV), the message
// (subject and body with {{fields}} from the list's columns, or a saved
// template), the server's preview (who gets it, who not and why, each
// recipient's message), and the pace to send at.
// ============================================================================

import React, { useEffect, useMemo, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, FileText, Loader2, Send, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { RawMailHtml } from "@/components/mail/raw-mail-html";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/store/hooks";
import { useMailStore } from "@/store/mails";
import { useFromOptions } from "@/lib/mail/from-options";
import { useMailTemplates } from "@/hooks/use-mail-tools";
import { csvHeader, csvRowCount, fieldKey } from "@/lib/mail/mail-fields";
import { htmlToPlainText } from "@/lib/mail/editor/html-tree";
import { MailToolError } from "@/lib/api/mail-tools";
import { previewMerge, startMerge, type MergePreview, type MergeView, type MissingFields } from "@/lib/api/mail-merges";
import { MailEditor, useHtmlEditor, type EditorContextType } from "@/app/v2/(version-2)/u/compose/_components/mail-editor/mail-editor";

const STEPS = ["Recipients", "Message", "Preview", "Send"] as const;
const MAX_CSV_BYTES = 2 * 1024 * 1024;
const PACES = [1, 5, 10, 20, 30];
const EXAMPLE_CSV = "email,firstName,company\njane@example.com,Jane,Acme\nsam@example.com,Sam,Globex";

const preview = (html: string) => DOMPurify.sanitize(html, { FORBID_TAGS: ["style", "form", "input", "button"], ADD_ATTR: ["target"] });

/** Hands the editor (inside MailEditor's provider) to the wizard, for the field chips and templates. */
function EditorBridge({ bridge }: { bridge: React.MutableRefObject<EditorContextType | null> }) {
  const ctx = useHtmlEditor();
  useEffect(() => {
    bridge.current = ctx;
  });
  return null;
}

function Stat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "warn" | "bad" }) {
  return (
    <div className="rounded-xl border border-border/70 bg-card/60 px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={cn("text-lg font-semibold tabular-nums", tone === "warn" && "text-amber-600 dark:text-amber-400", tone === "bad" && "text-destructive")}>{value}</p>
    </div>
  );
}

function MissingList({ items, total }: { items: MissingFields[]; total: number }) {
  return (
    <div className="space-y-1.5 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs">
      <p className="flex items-center gap-1.5 font-medium text-destructive">
        <AlertTriangle className="h-3.5 w-3.5" /> {total} {total === 1 ? "recipient has" : "recipients have"} no value for a field you used
      </p>
      <p className="text-muted-foreground">
        Add the values to your list, or give the field a fallback, like {"{{company|your team}}"}. The merge can&apos;t start until then.
      </p>
      <ul className="space-y-0.5">
        {items.slice(0, 8).map((m) => (
          <li key={m.email} className="truncate">
            {m.email}: <span className="font-mono">{m.fields.join(", ")}</span>
          </li>
        ))}
        {total > 8 && <li className="text-muted-foreground">and {total - 8} more</li>}
      </ul>
    </div>
  );
}

export function MergeWizard({ onDone, onCancel }: { onDone: (merge: MergeView) => void; onCancel: () => void }) {
  const [step, setStep] = useState(0);
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [html, setHtml] = useState("");
  const [editorKey, setEditorKey] = useState(0);
  const [editorStart, setEditorStart] = useState("");
  const [from, setFrom] = useState<string>("");
  const [perMinute, setPerMinute] = useState(10);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<MergePreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<EditorContextType | null>(null);
  const lastFocus = useRef<"subject" | "body">("body");

  const sharedMailbox = useMailStore((s) => s.activeSharedMailbox);
  const account = useAppSelector((s) => s.accounts.currAccount?.email)?.toLowerCase() ?? "";
  const allFrom = useFromOptions();
  // The merge sends from this mailbox: its own address or an alias (a shared mailbox always sends as itself)
  const fromOptions = useMemo(
    () => (sharedMailbox ? [] : allFrom.filter((o) => o.kind === "alias" || o.email.toLowerCase() === account)),
    [allFrom, sharedMailbox, account]
  );
  const { items: templates } = useMailTemplates();

  const columns = useMemo(() => csvHeader(csv), [csv]);
  const rows = useMemo(() => csvRowCount(csv), [csv]);
  const hasEmail = columns.some((c) => fieldKey(c) === "email");

  const readFile = (file: File) => {
    if (file.size > MAX_CSV_BYTES) return toast.error("The file is too large. Use a CSV under 2 MB.");
    const reader = new FileReader();
    reader.onload = () => {
      setCsv(String(reader.result ?? ""));
      setFileName(file.name);
    };
    reader.onerror = () => toast.error("Could not read the file.");
    reader.readAsText(file);
  };

  const insertField = (field: string) => {
    const token = `{{${field}}}`;
    if (lastFocus.current === "subject") {
      const el = subjectRef.current;
      const start = el?.selectionStart ?? subject.length;
      const end = el?.selectionEnd ?? subject.length;
      setSubject(subject.slice(0, start) + token + subject.slice(end));
      requestAnimationFrame(() => {
        el?.focus();
        el?.setSelectionRange(start + token.length, start + token.length);
      });
    } else {
      editorRef.current?.editor?.chain().focus().insertContent(token).run();
    }
  };

  const applyTemplate = (id: string) => {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    if (t.subject) setSubject(t.subject);
    setEditorStart(t.body);
    setHtml(t.body);
    setEditorKey((k) => k + 1);
  };

  const runPreview = async (at = index, sender = from) => {
    setLoading(true);
    setPreviewError(null);
    try {
      const r = await previewMerge({ subject, html, csv, from: sender || undefined, index: at });
      setResult(r);
      if (r.sample) setIndex(r.sample.index);
      if (!sender && r.from) setFrom(r.from);
    } catch (e) {
      setPreviewError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // The preview loads when its step opens
  useEffect(() => {
    if (step === 2) void runPreview(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const bodyText = htmlToPlainText(html).trim();
  const canNext = step === 0 ? hasEmail && rows > 0 : step === 1 ? !!subject.trim() && !!bodyText : step === 2 ? !!result && result.sendable > 0 && result.missing_count === 0 : true;

  const maxPace = result?.limits.max_per_minute ?? 30;
  const paces = PACES.filter((p) => p <= maxPace);
  const sendable = result?.sendable ?? 0;
  const minutes = Math.ceil(sendable / Math.max(1, perMinute));
  const today = result?.limits.sendable_today ?? null;

  const start = async () => {
    setStarting(true);
    try {
      const merge = await startMerge({ name: name.trim() || undefined, subject, html, csv, from: from || undefined, per_minute: perMinute });
      toast.success(`Mail merge started: ${merge.total} messages`);
      onDone(merge);
    } catch (e) {
      const details = e instanceof MailToolError ? (e.details as { missing_fields?: MissingFields[] } | null) : null;
      toast.error((e as Error).message);
      if (details?.missing_fields?.length) {
        setStep(2);
      }
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 p-4">
      {/* Steps */}
      <ol className="flex items-center gap-2 text-xs">
        {STEPS.map((label, i) => (
          <li key={label} className="flex items-center gap-2">
            <span
              className={cn(
                "flex h-6 items-center gap-1.5 rounded-full border px-2.5 font-medium",
                i === step ? "border-primary/30 bg-primary/10 text-primary" : i < step ? "border-border text-foreground" : "border-border/60 text-muted-foreground"
              )}
            >
              <span className="tabular-nums">{i + 1}</span> {label}
            </span>
            {i < STEPS.length - 1 && <span className="h-px w-3 bg-border sm:w-6" />}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold">Who gets it</h2>
            <p className="text-xs text-muted-foreground">
              Upload or paste a CSV with a header row and an <span className="font-mono">email</span> column. Other columns become fields you can use in
              the message, like {"{{firstName}}"}. Up to 500 recipients.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => fileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" /> Upload CSV
            </Button>
            {fileName && <span className="truncate text-xs text-muted-foreground">{fileName}</span>}
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv,text/plain"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) readFile(file);
              }}
            />
          </div>
          <Textarea
            value={csv}
            onChange={(e) => {
              setCsv(e.target.value);
              setFileName(null);
            }}
            placeholder={EXAMPLE_CSV}
            className="min-h-[180px] font-mono text-xs"
            spellCheck={false}
          />
          {csv.trim() && (
            <div className="space-y-1.5 text-xs">
              {hasEmail ? (
                <p className="text-muted-foreground">
                  About {rows} {rows === 1 ? "row" : "rows"}. Columns:
                </p>
              ) : (
                <p className="text-destructive">The first row needs an “email” column.</p>
              )}
              <div className="flex flex-wrap gap-1">
                {columns.map((c) => (
                  <span key={c} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Kept mounted (hidden on other steps): the editor keeps its text and cursor */}
      <section className={cn("space-y-3", step !== 1 && "hidden")}>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">The message</h2>
              <p className="text-xs text-muted-foreground">Click a field to put it where your cursor is. Each person gets their own values.</p>
            </div>
            {templates.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <FileText className="h-3.5 w-3.5" /> Use a template
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="max-h-72 w-60 overflow-y-auto">
                  {templates.map((t) => (
                    <DropdownMenuItem key={t.id} className="flex-col items-start gap-0 text-xs" onClick={() => applyTemplate(t.id)}>
                      <span className="w-full truncate font-medium">{t.name}</span>
                      {t.subject && <span className="w-full truncate text-[11px] text-muted-foreground">{t.subject}</span>}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="merge-name" className="text-xs">
                Name (only you see it)
              </Label>
              <Input id="merge-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="March newsletter" maxLength={200} className="h-9 text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="merge-subject" className="text-xs">
                Subject
              </Label>
              <Input
                id="merge-subject"
                ref={subjectRef}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                onFocus={() => (lastFocus.current = "subject")}
                placeholder="Hi {{firstName}}, a quick question"
                maxLength={998}
                className="h-9 text-sm"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-[11px] text-muted-foreground">Fields:</span>
            {columns.map((c) => (
              <button
                key={c}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertField(c)}
                className="rounded-md border border-border/70 px-1.5 py-0.5 font-mono text-[11px] hover:border-primary/40 hover:bg-primary/5"
              >
                {`{{${c}}}`}
              </button>
            ))}
          </div>
          <div className="flex h-80 flex-col" onFocusCapture={(e) => (e.target as HTMLElement).closest(".ProseMirror") && (lastFocus.current = "body")}>
            <MailEditor
              key={editorKey}
              defaultValue={editorStart}
              height="200px"
              placeholder="Hi {{firstName}}, …"
              onChange={setHtml}
              headerElement={<EditorBridge bridge={editorRef} />}
            />
          </div>
          <p className="text-[11px] text-muted-foreground">
            Attachments and pasted images are not sent with a mail merge. Use {"{{field|fallback}}"} for a value some rows may not have.
          </p>
      </section>

      {step === 2 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Check it</h2>
              <p className="text-xs text-muted-foreground">Who gets it, who doesn&apos;t and why, and what each person sees.</p>
            </div>
            {fromOptions.length > 1 && (
              <div className="w-64 space-y-1">
                <Label className="text-xs">From</Label>
                <Select
                  value={fromOptions.some((o) => o.email.toLowerCase() === from.toLowerCase()) ? fromOptions.find((o) => o.email.toLowerCase() === from.toLowerCase())!.email : undefined}
                  onValueChange={(v) => {
                    setFrom(v);
                    void runPreview(index, v);
                  }}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder={from || "Your address"} />
                  </SelectTrigger>
                  <SelectContent>
                    {fromOptions.map((o) => (
                      <SelectItem key={o.email} value={o.email} className="text-xs">
                        {o.email}
                        {o.kind === "alias" ? " · alias" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {loading && !result ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : previewError && !result ? (
            <div className="space-y-2 py-6 text-center text-sm">
              <p className="text-destructive">{previewError}</p>
              <Button variant="outline" size="sm" onClick={() => void runPreview()}>
                Try again
              </Button>
            </div>
          ) : result ? (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Will get it" value={result.sendable} />
                <Stat label="Skipped" value={result.excluded.length} tone={result.excluded.length ? "warn" : undefined} />
                <Stat label="Invalid rows" value={result.invalid_count} tone={result.invalid_count ? "warn" : undefined} />
                <Stat label="Duplicates removed" value={result.duplicates} />
              </div>

              {result.missing_count > 0 && <MissingList items={result.missing_fields} total={result.missing_count} />}

              {result.excluded.length > 0 && (
                <div className="space-y-1 rounded-xl border border-border/70 p-3 text-xs">
                  <p className="font-medium">Skipped: they won&apos;t get it</p>
                  <ul className="space-y-0.5 text-muted-foreground">
                    {result.excluded.slice(0, 8).map((x) => (
                      <li key={x.email} className="truncate">
                        {x.email}: {x.reason === "unsubscribed" ? "unsubscribed from your mail" : "the address bounced lately"}
                      </li>
                    ))}
                    {result.excluded.length > 8 && <li>and {result.excluded.length - 8} more</li>}
                  </ul>
                </div>
              )}

              {result.invalid_count > 0 && (
                <div className="space-y-1 rounded-xl border border-border/70 p-3 text-xs">
                  <p className="font-medium">Rows without a valid address (left out)</p>
                  <ul className="space-y-0.5 text-muted-foreground">
                    {result.invalid.slice(0, 8).map((x) => (
                      <li key={x.row} className="truncate">
                        Row {x.row}: {x.value || "(empty)"}
                      </li>
                    ))}
                    {result.invalid_count > 8 && <li>and {result.invalid_count - 8} more</li>}
                  </ul>
                </div>
              )}

              {result.sample && (
                <div className="space-y-2 rounded-xl border border-border/70 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 text-xs">
                      <span className="text-muted-foreground">
                        Recipient {result.sample.index + 1} of {result.total}:
                      </span>{" "}
                      <span className="font-medium">{result.sample.email}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                      <Button variant="ghost" size="icon" className="h-7 w-7" disabled={loading || result.sample.index <= 0} onClick={() => void runPreview(result.sample!.index - 1)} aria-label="Previous recipient">
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        disabled={loading || result.sample.index >= result.total - 1}
                        onClick={() => void runPreview(result.sample!.index + 1)}
                        aria-label="Next recipient"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  {result.sample.excluded && (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      This person won&apos;t get it: {result.sample.excluded === "unsubscribed" ? "they unsubscribed" : "the address bounced lately"}.
                    </p>
                  )}
                  {result.sample.missing.length > 0 && (
                    <p className="text-xs text-destructive">No value for: {result.sample.missing.join(", ")}</p>
                  )}
                  <p className="text-sm">
                    <span className="text-muted-foreground">Subject: </span>
                    <span className="font-medium">{result.sample.subject}</span>
                  </p>
                  <div className="max-h-80 overflow-y-auto rounded-md border border-border/50">
                    <RawMailHtml html={preview(result.sample.html)} className="p-3" />
                  </div>
                  <p className="text-[11px] text-muted-foreground">An unsubscribe link is added at the bottom of each message.</p>
                </div>
              )}
            </>
          ) : null}
        </section>
      )}

      {step === 3 && result && (
        <section className="space-y-4">
          <div>
            <h2 className="text-base font-semibold">Send</h2>
            <p className="text-xs text-muted-foreground">Nothing goes out until you press Start.</p>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Pace</Label>
            <Select value={String(perMinute)} onValueChange={(v) => setPerMinute(Number(v))}>
              <SelectTrigger className="h-9 w-56 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {paces.map((p) => (
                  <SelectItem key={p} value={String(p)} className="text-sm">
                    {p} per minute
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground">A slower pace looks more like normal mail to other providers.</p>
          </div>
          <ul className="list-disc space-y-1.5 rounded-xl border border-border/70 bg-card/60 py-3 pl-8 pr-3 text-sm">
            <li>
              {sendable} individual {sendable === 1 ? "email" : "emails"}, one per person, from {result.from}. Nobody sees the other recipients.
            </li>
            <li>
              About {perMinute} per minute, so it takes about {minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`}. You can pause or
              cancel it at any time.
            </li>
            <li>Each message has an unsubscribe link. People who unsubscribe, or whose address bounces, are skipped.</li>
            <li>
              They count toward your daily sending limit
              {today !== null ? `: you can send ${today} more today.` : "."}
              {today !== null && today < sendable && " The rest wait and go out by themselves when the limit allows."}
            </li>
          </ul>
          {result.limits.active_merges >= result.limits.max_active_merges && (
            <p className="text-xs text-destructive">
              {result.limits.max_active_merges} mail merges are already sending. Wait for one to finish, or pause one.
            </p>
          )}
        </section>
      )}

      <div className="flex items-center justify-between border-t pt-4">
        <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => (step === 0 ? onCancel() : setStep(step - 1))} disabled={starting}>
          <ArrowLeft className="h-3.5 w-3.5" /> {step === 0 ? "Cancel" : "Back"}
        </Button>
        {step < 3 ? (
          <Button size="sm" className="gap-1.5" disabled={!canNext || loading} onClick={() => setStep(step + 1)}>
            Next <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <Button size="sm" className="gap-1.5" disabled={starting || sendable === 0} onClick={() => void start()}>
            {starting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Start sending to {sendable}
          </Button>
        )}
      </div>
    </div>
  );
}
