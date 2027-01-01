"use client";

// ============================================================================
// The composer's "Templates" menu: the mailbox's saved templates (a shared
// mailbox's are its team's). Picking one puts its text at the cursor and its
// subject in an empty Subject, with {{placeholders}} filled from the first
// recipient where known (name, email); the rest stay for the writer. The
// current message can be saved as a template.
// ============================================================================

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { FileText, Loader2, Plus, Settings2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useMailTemplates } from "@/hooks/use-mail-tools";
import { createTemplate, type TemplateView } from "@/lib/api/mail-templates";
import { fillKnownFields, recipientFields } from "@/lib/mail/mail-fields";
import { splitMailHtml } from "@/lib/mail/editor/mail-content";
import { useMailStore } from "@/store/mails";
import { useHtmlEditor } from "./mail-editor/mail-editor";

export function TemplatesMenu({
  firstRecipient,
  subject,
  onSubjectChange,
}: {
  firstRecipient?: string;
  subject: string;
  onSubjectChange?: (subject: string) => void;
}) {
  const { editor, getHTML } = useHtmlEditor();
  const { available, items, isLoading } = useMailTemplates();
  const sharedMailbox = useMailStore((s) => s.activeSharedMailbox);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? items.filter((t) => t.name.toLowerCase().includes(q) || (t.subject ?? "").toLowerCase().includes(q)) : items;
  }, [items, query]);

  if (!available) return null;

  const insert = (t: TemplateView) => {
    const fields = recipientFields(firstRecipient);
    editor?.chain().focus().insertContent(fillKnownFields(t.body, fields, { html: true })).run();
    if (t.subject && !subject.trim() && onSubjectChange) onSubjectChange(fillKnownFields(t.subject, fields));
    setOpen(false);
    const left = fillKnownFields(`${t.subject ?? ""} ${t.body}`, fields).match(/\{\{[^{}]+\}\}/g);
    if (left?.length) toast.info("Fill in the {{fields}} left in the message before you send it.");
  };

  const save = async () => {
    const body = splitMailHtml(getHTML()).body.trim();
    if (!name.trim()) return toast.error("Give the template a name.");
    if (!body) return toast.error("Write the message first.");
    setSaving(true);
    try {
      await createTemplate({ name: name.trim(), subject: subject.trim() || undefined, body });
      toast.success("Template saved");
      setSaveOpen(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            title="Templates"
            aria-label="Templates"
            className="h-8.5 w-8.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors"
          >
            <FileText size={15} />
          </Button>
        </PopoverTrigger>
        <PopoverContent side="top" align="end" className="w-72 p-2.5 rounded-xl shadow-lg border border-border bg-popover">
          <div className="flex items-center justify-between mb-2 px-1">
            <h4 className="text-xs font-semibold text-foreground">{sharedMailbox ? "Team templates" : "Templates"}</h4>
            <Link href="/v2/u/settings#templates" className="text-muted-foreground hover:text-foreground" title="Manage templates" onClick={() => setOpen(false)}>
              <Settings2 className="h-3.5 w-3.5" />
            </Link>
          </div>
          {items.length > 6 && (
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search templates" className="mb-2 h-8 text-xs" />
          )}
          {isLoading ? (
            <div className="flex justify-center py-3">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          ) : shown.length > 0 ? (
            <div className="max-h-56 space-y-1 overflow-y-auto">
              {shown.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => insert(t)}
                  className="flex w-full flex-col items-start gap-0.5 rounded-lg border border-border/60 px-2.5 py-2 text-left text-xs transition-colors hover:border-border hover:bg-muted/70"
                >
                  <span className="w-full truncate font-medium text-foreground">{t.name}</span>
                  {t.subject && <span className="w-full truncate text-[11px] text-muted-foreground">{t.subject}</span>}
                </button>
              ))}
            </div>
          ) : (
            <p className="py-3 text-center text-xs text-muted-foreground">{items.length ? "No template matches." : "No templates yet."}</p>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2 h-8 w-full justify-start gap-2 text-xs"
            onClick={() => {
              setName(subject.trim());
              setOpen(false);
              setSaveOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" /> Save this message as a template
          </Button>
        </PopoverContent>
      </Popover>

      <Dialog open={saveOpen} onOpenChange={(o) => !saving && setSaveOpen(o)}>
        <DialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base">Save as template</DialogTitle>
            <DialogDescription className="text-xs">
              Saves the subject and the text you wrote (not the signature or quoted mail).
              {sharedMailbox ? " Everyone who uses this shared mailbox can use it." : ""} Use {"{{firstName}}"} or {"{{company|your team}}"} for parts that change.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <Label htmlFor="template-name" className="text-xs">
              Name
            </Label>
            <Input id="template-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus className="h-9 text-sm" />
          </form>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setSaveOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => void save()} disabled={saving}>
              {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
