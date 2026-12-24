"use client";

import React, { useMemo, useState } from "react";
import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import DOMPurify from "dompurify";
import { MoreHorizontal, PenLine, X } from "lucide-react";
import { RAW_BLOCK_NODE } from "@/lib/mail/editor/email-serializer";
import { QUOTE_ATTR, SIGNATURE_ATTR } from "@/lib/mail/editor/mail-content";
import { cn } from "@/lib/utils";

export type RawBlockKind = "quote" | "signature";

/** Preview only: what the editor shows. The stored HTML is sent as it is. */
const preview = (html: string) => DOMPurify.sanitize(html, { FORBID_TAGS: ["style", "form", "input", "button"], ADD_ATTR: ["target"] });

function RawBlockView({ node, deleteNode, selected }: ReactNodeViewProps) {
  const kind = node.attrs.kind as RawBlockKind;
  const html = node.attrs.html as string;
  const [open, setOpen] = useState(false);
  const safe = useMemo(() => (kind === "signature" || open ? preview(html) : ""), [html, kind, open]);

  if (kind === "signature") {
    return (
      <NodeViewWrapper
        data-drag-handle=""
        contentEditable={false}
        className={cn(
          "group/sig relative my-1 rounded-md border border-transparent px-1 py-0.5 hover:border-border/70",
          selected && "border-primary/40"
        )}
      >
        <div className="mail-raw-html text-muted-foreground" dangerouslySetInnerHTML={{ __html: safe }} />
        <span className="pointer-events-none absolute -top-2 left-1 hidden items-center gap-1 rounded bg-background px-1 text-[10px] text-muted-foreground group-hover/sig:flex">
          <PenLine className="h-2.5 w-2.5" /> Signature
        </span>
        <button
          type="button"
          onClick={deleteNode}
          title="Remove signature"
          aria-label="Remove signature"
          className="absolute -top-2 right-1 hidden h-5 w-5 items-center justify-center rounded-full border border-border bg-background text-muted-foreground hover:text-foreground group-hover/sig:flex"
        >
          <X className="h-3 w-3" />
        </button>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper contentEditable={false} className="my-2">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          title={open ? "Hide quoted text" : "Show quoted text"}
          aria-label={open ? "Hide quoted text" : "Show quoted text"}
          aria-expanded={open}
          className="inline-flex h-4 items-center rounded-sm bg-muted px-1.5 text-muted-foreground hover:bg-muted-foreground/20 hover:text-foreground"
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </button>
        {open && (
          <button
            type="button"
            onClick={deleteNode}
            className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            Remove quoted text
          </button>
        )}
      </div>
      {open && <div className="mail-raw-html mt-2 select-text" dangerouslySetInnerHTML={{ __html: safe }} />}
    </NodeViewWrapper>
  );
}

/**
 * A block of HTML the editor shows but never rewrites: the quoted original of a reply/forward
 * (collapsed under "…") and the signature. The serializer passes `html` through unchanged.
 */
export const MailRawBlock = Node.create({
  name: RAW_BLOCK_NODE,
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,
  isolating: true,

  addAttributes() {
    return {
      kind: {
        default: "quote" as RawBlockKind,
        parseHTML: (el) => (el.hasAttribute(SIGNATURE_ATTR) ? "signature" : "quote"),
        renderHTML: () => ({}),
      },
      html: {
        default: "",
        parseHTML: (el) => el.innerHTML,
        renderHTML: () => ({}),
      },
    };
  },

  parseHTML() {
    return [{ tag: `div[${QUOTE_ATTR}]` }, { tag: `div[${SIGNATURE_ATTR}]` }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const marker = node.attrs.kind === "signature" ? SIGNATURE_ATTR : QUOTE_ATTR;
    if (typeof document === "undefined") return ["div", mergeAttributes(HTMLAttributes, { [marker]: "1" })];
    // Copying the block keeps its content (sanitized: this HTML only goes to the clipboard).
    const el = document.createElement("div");
    el.setAttribute(marker, "1");
    el.innerHTML = preview(node.attrs.html as string);
    return el;
  },

  addNodeView() {
    return ReactNodeViewRenderer(RawBlockView);
  },
});
