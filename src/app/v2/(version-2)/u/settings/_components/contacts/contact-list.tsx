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
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ignoreContacts, unignoreContacts } from "@/db/contacts";
import { deleteCards } from "@/lib/contacts/api";
import type { AddressBook, ContactCard } from "@/lib/contacts/cards";
import { SettingSelectRow, SettingsSection } from "../shared";
import ContactDialog from "./contact-dialog";

/** Contacts drawn at first; scrolling near the end of the table draws the next ones. */
const PAGE = 50;
/** How close to the end of the table (px) the next ones are drawn. */
const LOAD_AHEAD = 240;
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

  const bookName = useMemo(() => new Map(books.map((b) => [b.id, b.name])), [books]);
  const showBook = books.length > 1;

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
      {found.length > 0 && (
        // The table scrolls inside its own box, under a header that stays: the page around it doesn't move.
        <div
          className="max-h-[min(60vh,560px)] overflow-auto rounded-xl border border-border/50"
          onScroll={(e) => {
            const el = e.currentTarget;
            if (found.length > shown && el.scrollTop + el.clientHeight >= el.scrollHeight - LOAD_AHEAD) {
              setShown((n) => n + PAGE);
            }
          }}
        >
          <table className="w-full caption-bottom text-sm">
            <TableHeader className="sticky top-0 z-10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 [&_tr]:border-border/50">
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-9 px-3">Name</TableHead>
                <TableHead className="h-9 px-3">Email</TableHead>
                <TableHead className="hidden h-9 px-3 md:table-cell">Phone</TableHead>
                <TableHead className="hidden h-9 px-3 lg:table-cell">Company</TableHead>
                {showBook && <TableHead className="hidden h-9 px-3 xl:table-cell">Address book</TableHead>}
                <TableHead className="h-9 w-[88px] px-3 text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {found.slice(0, shown).map((card) => (
                <TableRow key={card.id} className="border-border/30">
                  <TableCell className="max-w-[220px] px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                        {titleOf(card).charAt(0).toUpperCase()}
                      </span>
                      <span className="truncate font-medium text-foreground">{card.name || "—"}</span>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[260px] px-3 py-2">
                    <span className="block truncate text-muted-foreground" title={card.emails.map((e) => e.value).join(", ")}>
                      {card.emails[0]?.value || "—"}
                      {card.emails.length > 1 && <span className="ml-1 text-xs">+{card.emails.length - 1}</span>}
                    </span>
                  </TableCell>
                  <TableCell className="hidden max-w-[160px] truncate px-3 py-2 text-muted-foreground md:table-cell">
                    {card.phones[0]?.value || "—"}
                  </TableCell>
                  <TableCell className="hidden max-w-[180px] truncate px-3 py-2 text-muted-foreground lg:table-cell">
                    {card.organization || "—"}
                  </TableCell>
                  {showBook && (
                    <TableCell className="hidden max-w-[180px] truncate px-3 py-2 text-muted-foreground xl:table-cell">
                      {bookName.get(card.bookId) ?? "—"}
                    </TableCell>
                  )}
                  <TableCell className="px-3 py-1.5 text-right">
                    <div className="flex justify-end gap-1">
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
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </table>
        </div>
      )}
      {found.length > 0 && (
        <p className="pt-2 text-right text-xs text-muted-foreground">
          {found.length === (cards?.length ?? 0) ? `${found.length} contacts` : `${found.length} of ${cards?.length ?? 0} contacts`}
        </p>
      )}

      <ContactDialog contact={editing} books={books} onClose={() => setEditing(null)} onSaved={async (emails) => {
          // Saved as a contact: suggested again, even if it was removed from the suggestions before.
          await unignoreContacts(account, emails).catch(() => {});
          await onChanged();
        }}
      />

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
