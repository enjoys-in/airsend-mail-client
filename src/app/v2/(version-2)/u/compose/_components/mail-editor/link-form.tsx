"use client";

import React, { useState } from "react";
import type { Editor } from "@tiptap/react";
import { Check, ExternalLink, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Adds a scheme to bare addresses: "example.com" → https, "a@b.co" → mailto. */
export function normalizeHref(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (/^(https?:|mailto:|tel:)/i.test(v)) return v;
  if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(v)) return `mailto:${v}`;
  if (/^\+?[\d\s().-]{6,}$/.test(v)) return `tel:${v.replace(/[^\d+]/g, "")}`;
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/.test(v)) return `https://${v}`;
  return null;
}

/**
 * Edits the link at the selection: create, change, remove. With `withText`, a link can be
 * inserted with its own text when nothing is selected.
 */
export function LinkForm({ editor, withText = false, onDone }: { editor: Editor; withText?: boolean; onDone: () => void }) {
  const current = (editor.getAttributes("link").href as string | undefined) ?? "";
  const { from, to, empty } = editor.state.selection;
  const selectedText = empty ? "" : editor.state.doc.textBetween(from, to, " ");
  const [href, setHref] = useState(current);
  const [text, setText] = useState(selectedText);
  const [error, setError] = useState<string | null>(null);
  const showText = withText && empty && !current;

  const apply = () => {
    const url = normalizeHref(href);
    if (!url) {
      setError("Enter a web address, email or phone number");
      return;
    }
    const chain = editor.chain().focus();
    if (showText) {
      chain.insertContent({ type: "text", text: text.trim() || url.replace(/^mailto:|^tel:/, ""), marks: [{ type: "link", attrs: { href: url } }] }).insertContent(" ").run();
    } else {
      chain.extendMarkRange("link").setLink({ href: url }).run();
    }
    onDone();
  };

  const remove = () => {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    onDone();
  };

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
    >
      {showText && (
        <div className="space-y-1">
          <Label htmlFor="mail-link-text" className="text-[11px] text-muted-foreground">
            Text
          </Label>
          <Input id="mail-link-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Shown text" className="h-8 text-xs" />
        </div>
      )}
      <div className="space-y-1">
        {showText && (
          <Label htmlFor="mail-link-href" className="text-[11px] text-muted-foreground">
            Link
          </Label>
        )}
        <div className="flex items-center gap-1.5">
          <Input
            id="mail-link-href"
            autoFocus
            value={href}
            onChange={(e) => {
              setHref(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                editor.commands.focus();
                onDone();
              }
            }}
            placeholder="https://… or name@example.com"
            className="h-8 flex-1 text-xs"
          />
          <Button type="submit" size="icon" className="h-8 w-8 shrink-0" aria-label="Apply link" title="Apply">
            <Check className="h-3.5 w-3.5" />
          </Button>
          {current && (
            <>
              <Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label="Open link" title="Open" onClick={() => window.open(current, "_blank", "noopener,noreferrer")}>
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
              <Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0 text-destructive hover:text-destructive" aria-label="Remove link" title="Remove link" onClick={remove}>
                <Unlink className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      </div>
      {error && <p className="text-[11px] text-destructive">{error}</p>}
    </form>
  );
}
