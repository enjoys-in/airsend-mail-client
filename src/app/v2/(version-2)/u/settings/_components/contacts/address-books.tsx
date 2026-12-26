"use client";

import { memo, useMemo, useState, type FormEvent } from "react";
import { Book, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createBook, deleteBook, renameBook } from "@/lib/contacts/api";
import type { AddressBook, ContactCard } from "@/lib/contacts/cards";
import { SettingsSection } from "../shared";

interface AddressBooksProps {
  books: AddressBook[];
  cards: ContactCard[];
  onChanged: () => Promise<unknown>;
}

function AddressBooks({ books, cards, onChanged }: AddressBooksProps) {
  /** The address book being renamed, or "new". */
  const [editing, setEditing] = useState<AddressBook | "new" | null>(null);
  const [deleting, setDeleting] = useState<AddressBook | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const counts = useMemo(() => {
    const all = new Map<string, number>();
    for (const card of cards) all.set(card.bookId, (all.get(card.bookId) ?? 0) + 1);
    return all;
  }, [cards]);
  const sorted = useMemo(
    () => [...books].sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name)),
    [books],
  );

  const edit = (book: AddressBook | "new") => {
    setName(book === "new" ? "" : book.name);
    setEditing(book);
  };

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await work();
      await onChanged();
      toast.success(done);
      setEditing(null);
      setDeleting(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The address book couldn't be changed.");
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const chosen = name.trim();
    if (!chosen || !editing) return;
    if (editing === "new") void run(() => createBook(chosen), "Address book created.");
    else void run(() => renameBook(editing.id, chosen), "Address book renamed.");
  };

  return (
    <SettingsSection
      title="Address Books"
      description="Groups your contacts are kept in"
      icon={<Book className="size-4" />}
      action={
        <Button size="sm" variant="outline" className="rounded-xl" onClick={() => edit("new")}>
          <Plus className="mr-2 size-4" />
          New address book
        </Button>
      }
    >
      {sorted.length === 0 && (
        <p className="px-2 py-4 text-sm text-muted-foreground">Your address books show here after the first sync.</p>
      )}
      {sorted.map((book) => {
        const count = counts.get(book.id) ?? 0;
        return (
          <div key={book.id} className="flex items-center gap-3 px-2 py-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm font-medium text-foreground">{book.name}</span>
                {book.isDefault && <Badge variant="secondary" className="text-[10px]">Default</Badge>}
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {count === 1 ? "1 contact" : `${count} contacts`}
                {book.description && ` · ${book.description}`}
              </p>
            </div>
            <Button size="icon" variant="ghost" className="size-8" onClick={() => edit(book)} aria-label={`Rename ${book.name}`}>
              <Pencil className="size-4" />
            </Button>
            {/* New contacts go to the default one, so it stays */}
            {!book.isDefault && (
              <Button
                size="icon"
                variant="ghost"
                className="size-8 text-destructive hover:text-destructive"
                onClick={() => setDeleting(book)}
                aria-label={`Delete ${book.name}`}
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
        );
      })}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && !busy && setEditing(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{editing === "new" ? "New address book" : "Rename address book"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="address-book-name">Name</Label>
              <Input id="address-book-name" value={name} maxLength={120} autoFocus onChange={(e) => setName(e.target.value)} />
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy || !name.trim()}>
                {busy && <Loader2 className="mr-2 size-4 animate-spin" />}
                {editing === "new" ? "Create" : "Rename"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && !busy && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              {`Its contacts (${counts.get(deleting?.id ?? "") ?? 0}) are deleted too, here and on every device that syncs them. This can't be undone.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                if (deleting) void run(() => deleteBook(deleting.id), "Address book deleted.");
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

export default memo(AddressBooks);
