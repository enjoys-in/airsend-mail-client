"use client";

// ============================================================================
// Settings › Templates: the mailbox's saved messages (kept on the server, on
// every device). In a shared mailbox they are the team's, and changing them
// needs the "manage" role. The composer's Templates menu and "/" menu use them.
// ============================================================================

import React, { useState } from "react";
import { FileText, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { useMailTemplates } from "@/hooks/use-mail-tools";
import { createTemplate, deleteTemplate, updateTemplate, type TemplateView } from "@/lib/api/mail-templates";
import { htmlToPlainText } from "@/lib/mail/editor/html-tree";
import { useMailStore } from "@/store/mails";
import { MailEditor } from "@/app/v2/(version-2)/u/compose/_components/mail-editor/mail-editor";
import { SettingsPageHeader, SettingsSection } from "../shared";

type Draft = { id: string | null; name: string; subject: string; body: string };

const MailTemplatesSettings = ({ email }: { email: string }) => {
  const sharedMailbox = useMailStore((s) => s.activeSharedMailbox);
  const sharedRole = useMailStore((s) => s.activeSharedRole);
  const canEdit = !sharedMailbox || sharedRole === "manage" || sharedRole === "send_as";
  const { available, items, isLoading, error, revalidate } = useMailTemplates({ staleTime: 5_000 });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<TemplateView | null>(null);

  const save = async () => {
    if (!draft) return;
    if (!draft.name.trim()) return toast.error("Give the template a name.");
    if (!htmlToPlainText(draft.body).trim() && !/<img\b/i.test(draft.body)) return toast.error("Write the template's text.");
    setSaving(true);
    try {
      const input = { name: draft.name.trim(), subject: draft.subject.trim(), body: draft.body };
      if (draft.id) await updateTemplate(draft.id, input);
      else await createTemplate(input);
      toast.success(draft.id ? "Template saved" : "Template added");
      setDraft(null);
      void revalidate();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (t: TemplateView) => {
    try {
      await deleteTemplate(t.id);
      toast.success("Template deleted");
      void revalidate();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <SettingsPageHeader
        title="Templates"
        description="Messages you send often. Insert them from the composer's Templates menu, or type / in the message."
        icon={<FileText className="size-5" />}
        badge={sharedMailbox ? <Badge variant="outline" className="text-xs font-normal">Team · {sharedMailbox}</Badge> : undefined}
        action={
          canEdit && available ? (
            <Button size="sm" className="gap-1.5" onClick={() => setDraft({ id: null, name: "", subject: "", body: "" })}>
              <Plus className="h-4 w-4" /> New template
            </Button>
          ) : undefined
        }
      />

      <SettingsSection
        title={sharedMailbox ? "Team templates" : "Your templates"}
        description={
          sharedMailbox
            ? "Everyone who uses this shared mailbox sees these. Only people who can manage it can change them."
            : `Kept with ${email || "your account"} and available on all your devices.`
        }
      >
        {!available && !isLoading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Templates are not available on this server yet.</p>
        ) : isLoading ? (
          <div className="space-y-2 pt-2">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-12 w-full rounded-xl" />
            ))}
          </div>
        ) : error && items.length === 0 ? (
          <div className="space-y-2 py-6 text-center text-sm text-muted-foreground">
            <p>{error instanceof Error ? error.message : "Could not load templates"}</p>
            <Button variant="outline" size="sm" onClick={() => void revalidate()}>
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No templates yet. Add one, or save a message as a template from the composer.</p>
        ) : (
          items.map((t) => (
            <div key={t.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{t.name}</p>
                <p className="truncate text-xs text-muted-foreground">{t.subject || htmlToPlainText(t.body).slice(0, 120) || "(empty)"}</p>
                {t.fields.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {t.fields.map((f) => (
                      <span key={f} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">{`{{${f}}}`}</span>
                    ))}
                  </div>
                )}
              </div>
              {canEdit && (
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label={`Edit ${t.name}`}
                    onClick={() => setDraft({ id: t.id, name: t.name, subject: t.subject ?? "", body: t.body })}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" aria-label={`Delete ${t.name}`} onClick={() => setDeleting(t)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
      </SettingsSection>

      <Dialog open={!!draft} onOpenChange={(o) => !saving && !o && setDraft(null)}>
        <DialogContent className="sm:max-w-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base">{draft?.id ? "Edit template" : "New template"}</DialogTitle>
            <DialogDescription className="text-xs">
              Use {"{{firstName}}"}, {"{{lastName}}"} or {"{{email}}"} for the recipient, or {"{{company|your team}}"} with a fallback after “|”. The composer fills what it
              knows about the first recipient; a mail merge fills them from your list.
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="tpl-name" className="text-xs">
                    Name
                  </Label>
                  <Input id="tpl-name" value={draft.name} maxLength={120} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="h-9 text-sm" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tpl-subject" className="text-xs">
                    Subject (optional)
                  </Label>
                  <Input id="tpl-subject" value={draft.subject} maxLength={998} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} className="h-9 text-sm" />
                </div>
              </div>
              <div className="flex h-72 flex-col">
                <MailEditor
                  key={draft.id ?? "new"}
                  accountEmail={email}
                  defaultValue={draft.body}
                  height="180px"
                  placeholder="Write the template…"
                  onChange={(html) => setDraft((d) => (d ? { ...d, body: html } : d))}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setDraft(null)} disabled={saving}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => void save()} disabled={saving}>
              {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Delete “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>{sharedMailbox ? "It is removed for everyone who uses this mailbox." : "This can't be undone."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                const t = deleting;
                setDeleting(null);
                if (t) void remove(t);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default MailTemplatesSettings;
