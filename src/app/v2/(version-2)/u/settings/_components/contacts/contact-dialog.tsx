"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createCard, updateCard } from "@/lib/contacts/api";
import type { AddressBook, ContactCard, ContactFields, ContactValue } from "@/lib/contacts/cards";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY: ContactFields = { name: "", emails: [{ value: "" }], phones: [{ value: "" }], organization: "", title: "", note: "" };

interface ValuesProps {
  label: string;
  type: "email" | "tel";
  placeholder: string;
  values: ContactValue[];
  onChange: (values: ContactValue[]) => void;
}

/** One field per address or number, with a button for one more. */
function Values({ label, type, placeholder, values, onChange }: ValuesProps) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium">{label}</legend>
      {values.map((entry, i) => (
        <div key={entry.key ?? `new-${i}`} className="flex items-center gap-1.5">
          <Input
            type={type}
            value={entry.value}
            placeholder={placeholder}
            aria-label={`${label} ${i + 1}`}
            onChange={(e) => onChange(values.map((v, at) => (at === i ? { ...v, value: e.target.value } : v)))}
          />
          {values.length > 1 && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8 shrink-0"
              aria-label={`Remove ${entry.value || label.toLowerCase()}`}
              onClick={() => onChange(values.filter((_, at) => at !== i))}
            >
              <X className="size-4" />
            </Button>
          )}
        </div>
      ))}
      <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => onChange([...values, { value: "" }])}>
        <Plus className="mr-1 size-3.5" />
        Add another
      </Button>
    </fieldset>
  );
}

interface ContactDialogProps {
  /** The contact to change, "new" for a new one, or null while closed. */
  contact: ContactCard | "new" | null;
  books: AddressBook[];
  onClose: () => void;
  /** With the contact's email addresses as saved. */
  onSaved: (emails: string[]) => Promise<unknown>;
}

export default function ContactDialog({ contact, books, onClose, onSaved }: ContactDialogProps) {
  const id = useId();
  const [fields, setFields] = useState<ContactFields>(EMPTY);
  const [bookId, setBookId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Only as it opens: a sync meanwhile must not undo what is being typed
  useEffect(() => {
    if (!contact) return;
    setError("");
    if (contact === "new") {
      setFields(EMPTY);
      setBookId(books.find((book) => book.isDefault)?.id ?? books[0]?.id ?? "");
      return;
    }
    setFields({
      ...contact,
      emails: contact.emails.length ? contact.emails : [{ value: "" }],
      phones: contact.phones.length ? contact.phones : [{ value: "" }],
    });
    setBookId(contact.bookId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contact]);

  const set = (patch: Partial<ContactFields>) => {
    setFields((now) => ({ ...now, ...patch }));
    setError("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const emails = fields.emails.map((entry) => entry.value.trim()).filter(Boolean);
    const phones = fields.phones.map((entry) => entry.value.trim()).filter(Boolean);
    const wrong = emails.find((email) => !EMAIL.test(email));
    if (wrong) return setError(`“${wrong}” isn't an email address.`);
    if (!fields.name.trim() && emails.length === 0 && phones.length === 0) {
      return setError("Enter a name, an email address or a phone number.");
    }
    setBusy(true);
    try {
      if (contact === "new") await createCard(fields, bookId || undefined);
      else if (contact) await updateCard(contact, { ...fields, bookId });
      await onSaved(emails);
      toast.success(contact === "new" ? "Contact added." : "Contact saved.");
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The contact couldn't be saved.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={contact !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg rounded-2xl">
        <form onSubmit={submit} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{contact === "new" ? "New contact" : "Edit contact"}</DialogTitle>
            <DialogDescription>Saved to your address book, on every device that syncs it.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-name`}>Name</Label>
            <Input id={`${id}-name`} value={fields.name} autoFocus onChange={(e) => set({ name: e.target.value })} />
          </div>
          <Values label="Email" type="email" placeholder="name@example.com" values={fields.emails} onChange={(emails) => set({ emails })} />
          <Values label="Phone" type="tel" placeholder="+91 90000 00000" values={fields.phones} onChange={(phones) => set({ phones })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-organization`}>Company</Label>
              <Input id={`${id}-organization`} value={fields.organization} onChange={(e) => set({ organization: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-title`}>Job title</Label>
              <Input id={`${id}-title`} value={fields.title} onChange={(e) => set({ title: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-note`}>Note</Label>
            <Textarea id={`${id}-note`} rows={2} value={fields.note} onChange={(e) => set({ note: e.target.value })} />
          </div>
          {books.length > 1 && (
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-book`}>Address book</Label>
              <Select value={bookId} onValueChange={setBookId}>
                <SelectTrigger id={`${id}-book`}><SelectValue placeholder="Choose an address book" /></SelectTrigger>
                <SelectContent>
                  {books.map((book) => <SelectItem key={book.id} value={book.id}>{book.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="mr-2 size-4 animate-spin" />}
              {contact === "new" ? "Add contact" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
