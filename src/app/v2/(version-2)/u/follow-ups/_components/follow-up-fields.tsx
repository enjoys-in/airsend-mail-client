"use client";

// ============================================================================
// "Remind me if no reply": when (Off, 1–7 days, or a picked time) and an
// optional follow-up sent for the writer if nobody replied. Used by the
// composer's send options, the opened mail in Sent and the Follow-ups view.
// ============================================================================

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { FOLLOW_UP_DAYS, autoMessageHtml, type FollowUpWhen } from "@/lib/api/follow-ups";
import { AUTO_FOLLOW_UP_OFF_TEXT, useMailToolLimits } from "@/hooks/use-mail-tools";

export type FollowUpChoice = { kind: "off" } | { kind: "days"; days: number } | { kind: "at"; at: string };

export interface FollowUpValue {
  choice: FollowUpChoice;
  /** The follow-up is sent if nobody replied. */
  auto: boolean;
  /** Text (or HTML) of that follow-up. */
  autoText: string;
}

export const FOLLOW_UP_OFF: FollowUpValue = { choice: { kind: "off" }, auto: false, autoText: "" };

const MIN_AHEAD_MS = 5 * 60_000;
const MAX_DAYS = 90;

/** `yyyy-MM-ddTHH:mm` in local time, for <input type="datetime-local">. */
export const toLocalInput = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const dayLabel = (days: number) => (days === 1 ? "1 day" : `${days} days`);

/** What the API gets for a choice; null for Off. Throws with a message a person can read when the time is wrong. */
export function followUpWhen(choice: FollowUpChoice, base: Date = new Date()): FollowUpWhen | null {
  if (choice.kind === "off") return null;
  if (choice.kind === "days") return { remind_in_days: choice.days };
  const at = new Date(choice.at);
  if (!choice.at || Number.isNaN(at.getTime())) throw new Error("Pick a date and time for the reminder.");
  const from = Math.max(base.getTime(), Date.now());
  if (at.getTime() < from + MIN_AHEAD_MS) throw new Error("Pick a reminder time at least 5 minutes after the mail goes out.");
  if (at.getTime() > from + MAX_DAYS * 86_400_000) throw new Error(`Pick a reminder time within ${MAX_DAYS} days.`);
  return { remind_at: at.toISOString() };
}

/** The setting of a send (settings.follow_up), or null for Off. Throws like followUpWhen. */
export function followUpSetting(value: FollowUpValue, base?: Date) {
  const when = followUpWhen(value.choice, base);
  if (!when) return null;
  const html = value.auto ? autoMessageHtml(value.autoText) : "";
  if (value.auto && !html) throw new Error("Write the follow-up message, or turn it off.");
  return html ? { ...when, auto_message: html } : when;
}

/** Short words for a choice: "in 3 days", "Fri, Jan 8, 9:00 AM". */
export function choiceLabel(choice: FollowUpChoice): string {
  if (choice.kind === "off") return "Off";
  if (choice.kind === "days") return `in ${dayLabel(choice.days)}`;
  const d = new Date(choice.at);
  return Number.isNaN(d.getTime()) ? "Pick a time" : d.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** The time choices, as a row of small buttons and a date/time box. */
export function FollowUpTimePicker({
  choice,
  onChange,
  allowOff = true,
}: {
  choice: FollowUpChoice;
  onChange: (choice: FollowUpChoice) => void;
  allowOff?: boolean;
}) {
  const [pickedAt, setPickedAt] = useState(choice.kind === "at" ? choice.at : "");
  const now = new Date();
  const chip = (active: boolean) =>
    cn(
      "h-7 rounded-md border px-2.5 text-xs font-medium transition-colors",
      active ? "border-primary/30 bg-primary/10 text-primary" : "border-border/70 text-muted-foreground hover:bg-muted hover:text-foreground"
    );
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {allowOff && (
          <button type="button" className={chip(choice.kind === "off")} onClick={() => onChange({ kind: "off" })}>
            Off
          </button>
        )}
        {FOLLOW_UP_DAYS.map((d) => (
          <button key={d} type="button" className={chip(choice.kind === "days" && choice.days === d)} onClick={() => onChange({ kind: "days", days: d })}>
            {dayLabel(d)}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Input
          type="datetime-local"
          aria-label="Pick date and time"
          value={pickedAt}
          min={toLocalInput(new Date(now.getTime() + MIN_AHEAD_MS))}
          max={toLocalInput(new Date(now.getTime() + MAX_DAYS * 86_400_000))}
          onChange={(e) => {
            setPickedAt(e.target.value);
            if (e.target.value) onChange({ kind: "at", at: e.target.value });
          }}
          className={cn("h-8 flex-1 text-xs", choice.kind === "at" && "border-primary/40")}
        />
      </div>
    </div>
  );
}

/** The optional follow-up sent for the writer; a note instead where the organization admin turned it off. */
export function AutoMessageFields({
  value,
  onChange,
  disabled = false,
}: {
  value: Pick<FollowUpValue, "auto" | "autoText">;
  onChange: (next: Pick<FollowUpValue, "auto" | "autoText">) => void;
  disabled?: boolean;
}) {
  const id = React.useId();
  const { autoFollowUpAllowed } = useMailToolLimits();
  // Turned off by the organization admin: none is sent (an existing one is removed on save); reminders still work
  useEffect(() => {
    if (!autoFollowUpAllowed && value.auto) onChange({ ...value, auto: false });
  }, [autoFollowUpAllowed, value, onChange]);
  if (!autoFollowUpAllowed) {
    return <p className="text-[11px] text-muted-foreground">{AUTO_FOLLOW_UP_OFF_TEXT}. You still get the reminder.</p>;
  }
  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2">
        <Checkbox
          id={id}
          checked={value.auto}
          disabled={disabled}
          onCheckedChange={(c) => onChange({ ...value, auto: c === true })}
          className="mt-0.5"
        />
        <Label htmlFor={id} className="text-xs font-normal leading-snug">
          Send a follow-up if no reply
          <span className="block text-[11px] text-muted-foreground">It goes as a reply in the same thread, to the same people.</span>
        </Label>
      </div>
      {value.auto && (
        <Textarea
          value={value.autoText}
          onChange={(e) => onChange({ ...value, autoText: e.target.value })}
          placeholder="Hi, just checking in on my message below. Any update?"
          className="min-h-[72px] text-xs"
          maxLength={20_000}
        />
      )}
    </div>
  );
}

/**
 * A dialog for one follow-up: set one on a mail in Sent, or change one (time, auto message). `recipients` (set on a
 * mail in Sent): the To and Cc the mail showed, offered for the auto message (Bcc can't be known, so never guessed).
 */
export function FollowUpDialog({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  initial,
  allowOff = false,
  recipients,
  sendsTo,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  submitLabel: string;
  initial?: Partial<FollowUpValue>;
  allowOff?: boolean;
  recipients?: { to: string[]; cc: string[] };
  /** Changing one: who its follow-up goes to (shown, not chosen). */
  sendsTo?: string[];
  /** Resolves when saved; a thrown error's message is shown in the dialog. */
  onSubmit: (value: FollowUpValue, auto: { to: string[]; cc: string[] } | null) => Promise<void>;
}) {
  const [value, setValue] = useState<FollowUpValue>({ ...FOLLOW_UP_OFF, choice: { kind: "days", days: 3 }, ...initial });
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Each opening starts from the follow-up shown
  useEffect(() => {
    if (!open) return;
    setValue({ ...FOLLOW_UP_OFF, choice: { kind: "days", days: 3 }, ...initial });
    setPicked(new Set([...(recipients?.to ?? []), ...(recipients?.cc ?? [])]));
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const all = [...(recipients?.to ?? []).map((a) => ({ a, kind: "to" as const })), ...(recipients?.cc ?? []).map((a) => ({ a, kind: "cc" as const }))];

  const submit = async () => {
    setError(null);
    let autoTo: { to: string[]; cc: string[] } | null = null;
    try {
      followUpSetting(value);
      if (value.auto && recipients) {
        autoTo = { to: (recipients.to ?? []).filter((a) => picked.has(a)), cc: (recipients.cc ?? []).filter((a) => picked.has(a)) };
        if (autoTo.to.length === 0 && autoTo.cc.length === 0) throw new Error("Choose who gets the follow-up.");
        // The API wants at least one To: the first chosen Cc moves up
        if (autoTo.to.length === 0) autoTo = { to: autoTo.cc.slice(0, 1), cc: autoTo.cc.slice(1) };
      }
    } catch (e) {
      setError((e as Error).message);
      return;
    }
    setBusy(true);
    try {
      await onSubmit(value, autoTo);
      onOpenChange(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-base">{title}</DialogTitle>
          {description && <DialogDescription className="text-xs">{description}</DialogDescription>}
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Remind me</Label>
            <FollowUpTimePicker choice={value.choice} allowOff={allowOff} onChange={(choice) => setValue((v) => ({ ...v, choice }))} />
          </div>
          <AutoMessageFields value={value} onChange={(next) => setValue((v) => ({ ...v, ...next }))} disabled={value.choice.kind === "off"} />
          {value.auto && !recipients && sendsTo && sendsTo.length > 0 && (
            <p className="text-[11px] text-muted-foreground">Goes to: {sendsTo.join(", ")}</p>
          )}
          {value.auto && recipients && (
            <div className="space-y-1.5">
              <Label className="text-xs">Send it to</Label>
              {all.length === 0 ? (
                <p className="text-xs text-muted-foreground">The recipients of this mail could not be read.</p>
              ) : (
                <div className="max-h-32 space-y-1 overflow-y-auto">
                  {all.map(({ a, kind }) => (
                    <label key={`${kind}:${a}`} className="flex items-center gap-2 text-xs">
                      <Checkbox
                        checked={picked.has(a)}
                        onCheckedChange={(c) =>
                          setPicked((cur) => {
                            const next = new Set(cur);
                            if (c === true) next.add(a);
                            else next.delete(a);
                            return next;
                          })
                        }
                      />
                      <span className="w-6 shrink-0 text-muted-foreground">{kind === "to" ? "To" : "Cc"}</span>
                      <span className="truncate">{a}</span>
                    </label>
                  ))}
                  <p className="pt-1 text-[11px] text-muted-foreground">Bcc recipients are not shown and won&apos;t get it.</p>
                </div>
              )}
            </div>
          )}
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button size="sm" onClick={() => void submit()} disabled={busy}>
            {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
