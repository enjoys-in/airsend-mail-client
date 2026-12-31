"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface GuestDetails {
  name: string;
  email: string;
  notes: string;
}

interface DetailsFormProps {
  initial?: Partial<GuestDetails>;
  submitting: boolean;
  error: string | null;
  onSubmit: (details: GuestDetails) => void;
  onBack: () => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The guest's name, email and notes, then Book. */
export function DetailsForm({ initial, submitting, error, onSubmit, onBack }: DetailsFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [touched, setTouched] = useState(false);

  const nameError = touched && !name.trim() ? "Enter your name." : null;
  const emailError = touched && !EMAIL_RE.test(email.trim()) ? "Enter a valid email address." : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!name.trim() || !EMAIL_RE.test(email.trim())) return;
    onSubmit({ name: name.trim(), email: email.trim(), notes: notes.trim() });
  };

  return (
    <form onSubmit={submit} noValidate className="min-w-0 flex-1 space-y-5 p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-foreground">Enter details</h2>

      <div className="space-y-1.5">
        <Label htmlFor="booking-name">Name *</Label>
        <Input
          id="booking-name"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          aria-invalid={!!nameError}
          aria-describedby={nameError ? "booking-name-error" : undefined}
          autoFocus
        />
        {nameError && <p id="booking-name-error" className="text-xs text-destructive">{nameError}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="booking-email">Email *</Label>
        <Input
          id="booking-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          maxLength={254}
          aria-invalid={!!emailError}
          aria-describedby={emailError ? "booking-email-error" : undefined}
        />
        {emailError && <p id="booking-email-error" className="text-xs text-destructive">{emailError}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="booking-notes">Anything to share before the meeting?</Label>
        <Textarea id="booking-notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <Button type="button" variant="outline" onClick={onBack} disabled={submitting} className="sm:w-28">
          Back
        </Button>
        <Button type="submit" disabled={submitting} className="sm:min-w-40">
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? "Booking…" : "Book"}
        </Button>
      </div>
    </form>
  );
}
