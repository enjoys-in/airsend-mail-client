"use client";

import { memo, useMemo, useState } from "react";
import { Loader2, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ignoreContacts } from "@/db/contacts";
import { deleteCards } from "@/lib/contacts/api";
import type { AddressBook, ContactCard } from "@/lib/contacts/cards";
import { SettingSelectRow, SettingsSection } from "../shared";
import ContactDialog from "./contact-dialog";

/** Contacts shown before "Show more". */
const PAGE = 50;
const ALL = "all";

const titleOf = (card: ContactCard) => card.name || card.emails[0]?.value || card.phones[0]?.value || card.organization || "No name";

interface ContactListProps {
  account: string;
  books: AddressBook[];
  /** Undefined until this device's copy is read. */
  cards?: ContactCard[];
  onChanged: () => Promise<unknown>;
}

function ContactList({ account, books, cards, onChanged }: ContactListProps) {
  const [query, setQuery] = useState("");
  const [bookId, setBookId] = useState(ALL);
  const [shown, setShown] = useState(PAGE);
  const [editing, setEditing] = useState<ContactCard | "new" | null>(null);
  const [deleting, setDeleting] = useState<ContactCard | null>(null);
  const [busy, setBusy] = useState(false);

  // A book deleted while it was chosen
  const book = books.some((b) => b.id === bookId) ? bookId : ALL;
  const found = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return (cards ?? [])
      .filter((card) => book === ALL || card.bookId === book)
      .filter((card) => {
        const text = [card.name, card.organization, ...card.emails.map((e) => e.value), ...card.phones.map((p) => p.value)]
          .join(" ")
          .toLowerCase();
        return words.every((word) => text.includes(word));
      })
      .sort((a, b) => titleOf(a).localeCompare(titleOf(b)));
  }, [cards, query, book]);

  const remove = async (card: ContactCard) => {
    setBusy(true);
    try {
      await deleteCards([card.id]);
      await ignoreContacts(account, card.emails.map((email) => email.value));
      await onChanged();
      toast.success("Contact deleted.");
      setDeleting(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The contact couldn't be deleted.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingsSection
      title="Contacts"
      description={cards ? `${cards.length} in your address books` : "Loading your contacts…"}
      icon={<Users className="size-4" />}
      action={
        <Button size="sm" className="rounded-xl" onClick={() => setEditing("new")}>
          <Plus className="mr-2 size-4" />
          New contact
        </Button>
      }
    >
      <div className="flex flex-col gap-2 pb-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            placeholder="Search by name, email, phone or company"
            aria-label="Search contacts"
            className="h-9 pl-8"
            onChange={(e) => {
              setQuery(e.target.value);
              setShown(PAGE);
            }}
          />
        </div>
        {books.length > 1 && (
          <SettingSelectRow
            value={book}
            onValueChange={(value) => {
              setBookId(value);
              setShown(PAGE);
            }}
            options={[{ value: ALL, label: "All address books" }, ...books.map((b) => ({ value: b.id, label: b.name }))]}
          />
        )}
      </div>

      {cards && found.length === 0 && (
        <p className="px-2 py-6 text-center text-sm text-muted-foreground">
          {cards.length === 0 ? "No contacts yet. Add one, or sync to bring yours in." : "No contacts match."}
        </p>
      )}
      <ul className="divide-y divide-border/30">
        {found.slice(0, shown).map((card) => (
          <li key={card.id} className="flex items-center gap-3 px-2 py-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {titleOf(card).charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{titleOf(card)}</p>
              <p className="truncate text-xs text-muted-foreground">
                {[card.name ? card.emails[0]?.value : "", card.phones[0]?.value, card.organization].filter(Boolean).join(" · ")}
              </p>
            </div>
            <Button size="icon" variant="ghost" className="size-8" onClick={() => setEditing(card)} aria-label={`Edit ${titleOf(card)}`}>
              <Pencil className="size-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="size-8 text-destructive hover:text-destructive"
              onClick={() => setDeleting(card)}
              aria-label={`Delete ${titleOf(card)}`}
            >
              <Trash2 className="size-4" />
            </Button>
          </li>
        ))}
      </ul>
      {found.length > shown && (
        <div className="pt-3 text-center">
          <Button variant="ghost" size="sm" onClick={() => setShown((n) => n + PAGE)}>
            Show more ({found.length - shown} left)
          </Button>
        </div>
      )}

      <ContactDialog contact={editing} books={books} onClose={() => setEditing(null)} onSaved={onChanged} />

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && !busy && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting ? titleOf(deleting) : "contact"}?</AlertDialogTitle>
            <AlertDialogDescription>
              They are deleted on every device that syncs this address book, and mail from them doesn&apos;t add them again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                if (deleting) void remove(deleting);
              }}
            >
              {busy && <Loader2 className="mr-2 size-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsSection>
  );
}

export default memo(ContactList);
