"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertCircle, CalendarClock, Check, ExternalLink, Loader2, RefreshCw, User, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/store/hooks";
import TimeZoneSelect from "@/components/booking/time-zone-select";
import {
  bookingUrl,
  checkSlugAvailable,
  DEFAULT_BOOKING_URL_BASE,
  getBookingPage,
  saveBookingPage,
  toBookingError,
  type BookingPage,
  type BookingPageInput,
} from "@/lib/api/booking";
import { formatDuration } from "@/lib/booking-time";
import { SettingsSection, SettingSelectRow, SettingToggleRow } from "../../shared";
import { CopyButton } from "../app-passwords";
import WeeklyHoursEditor, { weeklyHoursProblem } from "./weekly-hours-editor";
import UpcomingBookings from "./upcoming-bookings";
import {
  BUFFER_LABEL,
  BUFFER_OPTIONS,
  DAYS_LABEL,
  defaultBookingInput,
  DURATION_CHOICES,
  LOCATION_CHOICES,
  MAX_DAYS_OPTIONS,
  NOTICE_LABEL,
  NOTICE_OPTIONS,
  slugProblem,
  toInput,
  withValue,
} from "./defaults";

type SlugState =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "available" }
  | { state: "taken"; reason: string }
  | { state: "error" };

function FieldRow({ label, htmlFor, description, children, className }: { label: string; htmlFor?: string; description?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-2 px-2 py-3", className)}>
      <div>
        <Label htmlFor={htmlFor} className="text-sm font-medium text-foreground sm:text-base">
          {label}
        </Label>
        {description && <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">{description}</p>}
      </div>
      {children}
    </div>
  );
}

const linkHost = (base: string) => base.replace(/^https?:\/\//, "");

/**
 * Settings › Calendar › Booking page: a personal "book a time with me" page on cal-dev. Org members have one too (it
 * is per person). Without a page the form shows defaults and "Create booking page".
 */
function BookingPageSettings() {
  const account = useAppSelector((s) => s.accounts?.currAccount);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [saved, setSaved] = useState<BookingPage | null>(null);
  const [base, setBase] = useState(DEFAULT_BOOKING_URL_BASE);
  const [form, setForm] = useState<BookingPageInput>(() => defaultBookingInput());
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [slugState, setSlugState] = useState<SlugState>({ state: "idle" });
  const rootRef = useRef<HTMLDivElement>(null);

  // ── Load ──
  useEffect(() => {
    let live = true;
    setLoading(true);
    setLoadError(null);
    getBookingPage()
      .then(({ page, booking_url_base }) => {
        if (!live) return;
        setBase(booking_url_base);
        setSaved(page);
        setForm(page ? toInput(page) : defaultBookingInput(account?.name, account?.email));
        setDirty(false);
        setLoading(false);
      })
      .catch((err) => {
        if (!live) return;
        setLoadError(toBookingError(err).message);
        setLoading(false);
      });
    return () => {
      live = false;
    };
    // the account only seeds defaults; it must not reload the page over unsaved edits
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload]);

  // ── Opened from the calendar toolbar or the composer: scroll here ──
  useEffect(() => {
    if (loading || typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("section") === "booking-page") {
      rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [loading]);

  const update = useCallback(<K extends keyof BookingPageInput>(key: K, value: BookingPageInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setDirty(true);
    setSaveError(null);
  }, []);

  // ── Live link-name check (debounced) ──
  const slugLocalProblem = slugProblem(form.slug);
  useEffect(() => {
    if (slugLocalProblem || (saved && saved.slug === form.slug)) {
      setSlugState({ state: "idle" });
      return;
    }
    const ctrl = new AbortController();
    setSlugState({ state: "checking" });
    const timer = setTimeout(() => {
      checkSlugAvailable(form.slug, ctrl.signal)
        .then((r) => setSlugState(r.available ? { state: "available" } : { state: "taken", reason: r.reason || "That link name is taken." }))
        .catch(() => !ctrl.signal.aborted && setSlugState({ state: "error" }));
    }, 450);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [form.slug, saved, slugLocalProblem]);

  const link = bookingUrl(base, saved?.slug ?? form.slug);
  const hoursProblem = weeklyHoursProblem(form.weekly_hours);
  const location = LOCATION_CHOICES.find((l) => l.value === form.location_type) ?? LOCATION_CHOICES[0];
  const needsLocationValue = form.location_type !== "airsend_meet";

  const problem = useMemo(() => {
    if (slugLocalProblem) return slugLocalProblem;
    if (slugState.state === "taken") return slugState.reason;
    if (!form.title.trim()) return "Give the page a title.";
    if (form.durations.length === 0) return "Choose at least one duration.";
    if (hoursProblem) return hoursProblem;
    if (needsLocationValue && !form.location_value.trim()) return `Enter the ${(location.valueLabel || "location").toLowerCase()}.`;
    return null;
  }, [slugLocalProblem, slugState, form.title, form.durations.length, hoursProblem, needsLocationValue, form.location_value, location.valueLabel]);

  const persist = async (input: BookingPageInput, successMessage: string) => {
    setSaving(true);
    setSaveError(null);
    try {
      const page = await saveBookingPage(
        { ...input, title: input.title.trim(), description: input.description.trim(), location_value: input.location_value.trim() },
        base,
      );
      setSaved(page);
      setForm(toInput(page));
      setDirty(false);
      toast.success(successMessage);
      return true;
    } catch (err) {
      const message = toBookingError(err).message;
      setSaveError(message);
      toast.error(message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    if (problem) {
      setSaveError(problem);
      return;
    }
    void persist(form, saved ? "Booking page saved." : "Booking page created. Share your link.");
  };

  // On/off of a page that exists applies at once (the saved values, not unsaved edits)
  const toggleEnabled = async (enabled: boolean) => {
    if (!saved) {
      update("enabled", enabled);
      return;
    }
    const ok = await persist({ ...toInput(saved), enabled }, enabled ? "Booking page is on." : "Booking page is off. The link shows \u201cnot available\u201d.");
    if (ok && dirty) setForm((f) => ({ ...f, enabled }));
  };

  const toggleDuration = (d: number) => {
    const has = form.durations.includes(d);
    const durations = (has ? form.durations.filter((x) => x !== d) : [...form.durations, d]).sort((a, b) => a - b);
    setForm((f) => ({
      ...f,
      durations,
      default_duration: durations.includes(f.default_duration) ? f.default_duration : durations[0] ?? f.default_duration,
    }));
    setDirty(true);
    setSaveError(null);
  };

  const discard = () => {
    setForm(saved ? toInput(saved) : defaultBookingInput(account?.name, account?.email));
    setDirty(false);
    setSaveError(null);
  };

  // ── Render ──
  const header = (
    <div className="flex items-center gap-2">
      {saved && <Badge variant={saved.enabled ? "default" : "outline"} className="text-xs font-normal">{saved.enabled ? "On" : "Off"}</Badge>}
      <Badge variant="outline" className="gap-1 text-xs font-normal">
        <User className="size-3" /> Personal
      </Badge>
    </div>
  );

  if (loading) {
    return (
      <div ref={rootRef} id="booking-page" className="scroll-mt-28">
        <SettingsSection title="Booking page" description="Let people pick a free time on your calendar." icon={<CalendarClock className="size-5" />}>
          <div className="space-y-3 py-3" aria-busy="true">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-24 w-full" />
          </div>
        </SettingsSection>
      </div>
    );
  }

  if (loadError) {
    return (
      <div ref={rootRef} id="booking-page" className="scroll-mt-28">
        <SettingsSection title="Booking page" description="Let people pick a free time on your calendar." icon={<CalendarClock className="size-5" />}>
          <div className="flex flex-col items-start gap-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" /> {loadError}
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => setReload((n) => n + 1)}>
              <RefreshCw className="size-4" /> Try again
            </Button>
          </div>
        </SettingsSection>
      </div>
    );
  }

  return (
    <div ref={rootRef} id="booking-page" className="scroll-mt-28 space-y-6">
      <SettingsSection
        title="Booking page"
        description="Share a link and let people book a free time on your calendar. Both of you get the invitation."
        icon={<CalendarClock className="size-5" />}
        badge={header}
      >
        {!saved && (
          <div className="mb-1 rounded-xl bg-primary/5 px-3 py-2.5 text-sm text-foreground">
            You don&apos;t have a booking page yet. Check the details below, then create it.
          </div>
        )}

        <SettingToggleRow
          label="Accept bookings"
          description={saved ? "Off: the link stays yours, but shows that the page isn't available." : "The page is live as soon as you create it."}
          checked={form.enabled}
          onCheckedChange={toggleEnabled}
          disabled={saving}
        />

        {/* Link name */}
        <FieldRow label="Link" htmlFor="booking-slug" description="Lowercase letters, numbers and hyphens.">
          <div className="flex min-w-0 items-stretch overflow-hidden rounded-md border border-input bg-background/80 focus-within:ring-2 focus-within:ring-ring">
            <span className="hidden shrink-0 items-center border-r border-input bg-muted/50 px-3 text-sm text-muted-foreground sm:flex">{linkHost(base)}</span>
            <input
              id="booking-slug"
              value={form.slug}
              onChange={(e) => update("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"))}
              maxLength={40}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={!!slugLocalProblem || slugState.state === "taken"}
              className="h-9 min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
            />
            <span className="flex shrink-0 items-center px-2.5" aria-live="polite">
              {slugState.state === "checking" && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Checking" />}
              {slugState.state === "available" && <Check className="size-4 text-emerald-600" aria-label="Available" />}
              {slugState.state === "taken" && <X className="size-4 text-destructive" aria-label="Taken" />}
            </span>
          </div>
          {form.slug && slugLocalProblem ? (
            <p className="text-xs text-destructive">{slugLocalProblem}</p>
          ) : slugState.state === "taken" ? (
            <p className="text-xs text-destructive">{slugState.reason}</p>
          ) : slugState.state === "available" ? (
            <p className="text-xs text-emerald-600 dark:text-emerald-400">Available.</p>
          ) : slugState.state === "error" ? (
            <p className="text-xs text-muted-foreground">Couldn&apos;t check this name now. Saving checks it again.</p>
          ) : null}

          {saved ? (
            <div className="flex min-w-0 items-center gap-1 rounded-lg bg-muted/40 py-1 pl-3 pr-1">
              <a href={link} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate font-mono text-xs text-primary hover:underline sm:text-sm">
                {link}
              </a>
              <CopyButton value={link} label="booking link" />
              <Button asChild variant="ghost" size="icon" className="size-8 shrink-0 rounded-lg">
                <a href={link} target="_blank" rel="noopener noreferrer" aria-label="Open booking page" title="Open booking page">
                  <ExternalLink className="size-4" />
                </a>
              </Button>
            </div>
          ) : null}
          {saved && saved.slug !== form.slug && !slugLocalProblem && (
            <p className="text-xs text-muted-foreground">After you save, the old link stops working.</p>
          )}
        </FieldRow>

        {/* Title + description */}
        <FieldRow label="Title" htmlFor="booking-title">
          <Input id="booking-title" value={form.title} maxLength={120} onChange={(e) => update("title", e.target.value)} className="bg-background/80" />
        </FieldRow>
        <FieldRow label="Description" htmlFor="booking-description" description="Optional. Shown under the title.">
          <Textarea
            id="booking-description"
            rows={3}
            maxLength={2000}
            value={form.description}
            onChange={(e) => update("description", e.target.value)}
            className="bg-background/80"
            placeholder="What the meeting is about, what to prepare…"
          />
        </FieldRow>

        {/* Durations */}
        <FieldRow label="Durations" description="Guests pick one of these. The highlighted one is the default.">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Durations">
            {DURATION_CHOICES.map((d) => {
              const on = form.durations.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleDuration(d)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium transition-colors",
                    on ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground",
                  )}
                >
                  {on && <Check className="size-3" />}
                  {formatDuration(d)}
                </button>
              );
            })}
          </div>
          {form.durations.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
              <span>Default:</span>
              {form.durations.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={form.default_duration === d}
                  onClick={() => update("default_duration", d)}
                  className={cn(
                    "rounded-full px-2.5 py-1 font-medium transition-colors",
                    form.default_duration === d ? "bg-primary text-primary-foreground" : "bg-muted/60 text-foreground hover:bg-muted",
                  )}
                >
                  {formatDuration(d)}
                </button>
              ))}
            </div>
          )}
          {form.durations.length === 0 && <p className="text-xs text-destructive">Choose at least one duration.</p>}
        </FieldRow>

        {/* Weekly hours */}
        <div className="px-2 pt-3">
          <p className="text-sm font-medium text-foreground sm:text-base">Weekly hours</p>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">When people can book, in the time zone below. Busy times on your calendar are left out.</p>
          <WeeklyHoursEditor value={form.weekly_hours} onChange={(v) => update("weekly_hours", v)} />
        </div>

        {/* Time zone + limits */}
        <div className="flex flex-col justify-between gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground sm:text-base">Time zone</p>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">Your weekly hours are in this zone. Guests see times in their own.</p>
          </div>
          <TimeZoneSelect value={form.timezone} onChange={(tz) => update("timezone", tz)} className="w-full sm:w-[260px]" />
        </div>
        <SettingSelectRow
          label="Buffer between meetings"
          description="Free time kept before and after each booking."
          value={String(form.buffer_minutes)}
          onValueChange={(v) => update("buffer_minutes", Number(v))}
          options={withValue(BUFFER_OPTIONS, form.buffer_minutes, BUFFER_LABEL)}
        />
        <SettingSelectRow
          label="Minimum notice"
          description="How soon before a meeting people can still book it."
          value={String(form.min_notice_minutes)}
          onValueChange={(v) => update("min_notice_minutes", Number(v))}
          options={withValue(NOTICE_OPTIONS, form.min_notice_minutes, NOTICE_LABEL)}
        />
        <SettingSelectRow
          label="Book up to"
          description="How far ahead people can book."
          value={String(form.max_days_ahead)}
          onValueChange={(v) => update("max_days_ahead", Number(v))}
          options={withValue(MAX_DAYS_OPTIONS, form.max_days_ahead, DAYS_LABEL)}
        />

        {/* Location */}
        <div className="space-y-2 pt-1">
          <SettingSelectRow
            label="Location"
            description={location.hint}
            value={form.location_type}
            onValueChange={(v) => update("location_type", v as BookingPageInput["location_type"])}
            options={LOCATION_CHOICES.map((l) => ({ value: l.value, label: l.label }))}
          />
          {needsLocationValue && (
            <div className="space-y-1.5 px-2 pb-2">
              <Label htmlFor="booking-location" className="text-xs text-muted-foreground">
                {location.valueLabel}
              </Label>
              <Input
                id="booking-location"
                value={form.location_value}
                maxLength={500}
                inputMode={form.location_type === "phone" ? "tel" : undefined}
                placeholder={location.placeholder}
                onChange={(e) => update("location_value", e.target.value)}
                className="bg-background/80"
              />
            </div>
          )}
        </div>

        {/* Save */}
        <div className="space-y-3 px-2 pt-4">
          {saveError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <p>{saveError}</p>
            </div>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {dirty && (
              <Button type="button" variant="ghost" onClick={discard} disabled={saving}>
                Discard changes
              </Button>
            )}
            <Button type="button" onClick={save} disabled={saving || (!!saved && !dirty) || slugState.state === "checking"} className="sm:min-w-44">
              {saving && <Loader2 className="size-4 animate-spin" />}
              {saved ? "Save" : "Create booking page"}
            </Button>
          </div>
        </div>
      </SettingsSection>

      {saved && (
        <SettingsSection
          title="Bookings"
          description="People who booked through your page. Cancelling emails the guest and removes the event."
          icon={<CalendarClock className="size-5" />}
        >
          <UpcomingBookings />
        </SettingsSection>
      )}
    </div>
  );
}

export default memo(BookingPageSettings);
