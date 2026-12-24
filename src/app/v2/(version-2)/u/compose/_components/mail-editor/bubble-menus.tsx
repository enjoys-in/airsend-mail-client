"use client";

import React, { useEffect, useState } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { NodeSelection } from "@tiptap/pm/state";
import { ArrowLeft, Bold, Code, ExternalLink, Italic, Link2, Palette, Pencil, Strikethrough, Trash2, Underline as UnderlineIcon, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useHtmlEditor } from "./mail-editor";
import { HIGHLIGHT_COLORS, TEXT_COLORS, ToolButton, ToolSeparator } from "./toolbar-parts";
import { LinkForm } from "./link-form";
import { AiBubbleButton, AiBubbleList } from "./ai/ai-tools-menu";

const shell = "flex items-center gap-0.5 rounded-xl border border-border/80 bg-popover/95 p-1 text-popover-foreground shadow-xl backdrop-blur-md";

const isNodeSelected = (editor: Editor, name: string) =>
  editor.state.selection instanceof NodeSelection && editor.state.selection.node.type.name === name;

function TextBubble({ editor }: { editor: Editor }) {
  const { linkEditor, setLinkEditor } = useHtmlEditor();
  const [mode, setMode] = useState<"format" | "color" | "ai">("format");
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      link: e.isActive("link"),
      color: (e.getAttributes("textStyle").color as string | undefined) ?? null,
      from: e.state.selection.from,
    }),
  });
  // A new selection starts on the formatting buttons again.
  useEffect(() => setMode("format"), [state.from]);
  const chain = () => editor.chain().focus();

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="mailTextBubble"
      options={{ placement: "top", offset: 8, flip: true, shift: { padding: 8 } }}
      shouldShow={({ editor: e, from, to }) => {
        if (!e.isEditable || from === to) return false;
        if (e.state.selection instanceof NodeSelection) return false;
        if (e.isActive("codeBlock")) return false;
        return e.state.doc.textBetween(from, to, " ").trim().length > 0;
      }}
    >
      {linkEditor === "bubble" ? (
        <div className={cn(shell, "w-80 p-2")}>
          <LinkForm editor={editor} onDone={() => setLinkEditor(null)} />
        </div>
      ) : mode === "ai" ? (
        <div className={cn(shell, "p-0")}>
          <AiBubbleList onBack={() => setMode("format")} />
        </div>
      ) : mode === "color" ? (
        <div className={cn(shell, "w-60 flex-col items-stretch gap-2 p-2")}>
          <div className="flex items-center gap-1">
            <ToolButton label="Back" onClick={() => setMode("format")}>
              <ArrowLeft className="h-3.5 w-3.5" />
            </ToolButton>
            <span className="text-[11px] font-medium text-muted-foreground">Text colour</span>
          </div>
          <div className="grid grid-cols-9 gap-1">
            {TEXT_COLORS.map((c) => (
              <button key={c} type="button" aria-label={c} title={c} onMouseDown={(e) => e.preventDefault()} onClick={() => chain().setColor(c).run()} className="h-5 w-5 rounded border border-border/70" style={{ backgroundColor: c }} />
            ))}
          </div>
          <span className="text-[11px] font-medium text-muted-foreground">Highlight</span>
          <div className="grid grid-cols-9 gap-1">
            {HIGHLIGHT_COLORS.map((c) => (
              <button key={c} type="button" aria-label={c} title={c} onMouseDown={(e) => e.preventDefault()} onClick={() => chain().setHighlight({ color: c }).run()} className="h-5 w-5 rounded border border-border/70" style={{ backgroundColor: c }} />
            ))}
          </div>
          <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => chain().unsetColor().unsetHighlight().run()}>
            Remove colours
          </Button>
        </div>
      ) : (
        <div className={shell} role="toolbar" aria-label="Selection formatting">
          <ToolButton label="Bold" shortcut="Mod-b" active={state.bold} onClick={() => chain().toggleBold().run()}>
            <Bold className="h-3.5 w-3.5" />
          </ToolButton>
          <ToolButton label="Italic" shortcut="Mod-i" active={state.italic} onClick={() => chain().toggleItalic().run()}>
            <Italic className="h-3.5 w-3.5" />
          </ToolButton>
          <ToolButton label="Underline" shortcut="Mod-u" active={state.underline} onClick={() => chain().toggleUnderline().run()}>
            <UnderlineIcon className="h-3.5 w-3.5" />
          </ToolButton>
          <ToolButton label="Strikethrough" shortcut="Mod-Shift-s" active={state.strike} onClick={() => chain().toggleStrike().run()}>
            <Strikethrough className="h-3.5 w-3.5" />
          </ToolButton>
          <ToolButton label="Inline code" shortcut="Mod-e" active={state.code} onClick={() => chain().toggleCode().run()}>
            <Code className="h-3.5 w-3.5" />
          </ToolButton>
          <ToolButton label="Colour" onClick={() => setMode("color")}>
            <Palette className="h-3.5 w-3.5" style={state.color ? { color: state.color } : undefined} />
          </ToolButton>
          <ToolButton label="Link" shortcut="Mod-k" active={state.link} onClick={() => setLinkEditor("bubble")}>
            <Link2 className="h-3.5 w-3.5" />
          </ToolButton>
          <AiBubbleButton onClick={() => setMode("ai")} />
        </div>
      )}
    </BubbleMenu>
  );
}

function LinkBubble({ editor }: { editor: Editor }) {
  const [editing, setEditing] = useState(false);
  const href = useEditorState({ editor, selector: ({ editor: e }) => (e.getAttributes("link").href as string | undefined) ?? "" });
  useEffect(() => setEditing(false), [href]);
  return (
    <BubbleMenu
      editor={editor}
      pluginKey="mailLinkBubble"
      options={{ placement: "bottom-start", offset: 6 }}
      shouldShow={({ editor: e, from, to }) => e.isEditable && from === to && e.isActive("link")}
    >
      {editing ? (
        <div className={cn(shell, "w-80 p-2")}>
          <LinkForm editor={editor} onDone={() => setEditing(false)} />
        </div>
      ) : (
        <div className={cn(shell, "max-w-sm")}>
          <a href={href} target="_blank" rel="noopener noreferrer" className="max-w-[220px] truncate px-1.5 text-xs text-primary underline-offset-2 hover:underline" title={href}>
            {href.replace(/^mailto:/, "")}
          </a>
          <ToolSeparator />
          <ToolButton label="Edit link" onClick={() => setEditing(true)}>
            <Pencil className="h-3.5 w-3.5" />
          </ToolButton>
          <ToolButton label="Open link" onClick={() => window.open(href, "_blank", "noopener,noreferrer")}>
            <ExternalLink className="h-3.5 w-3.5" />
          </ToolButton>
          <ToolButton label="Remove link" onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}>
            <Unlink className="h-3.5 w-3.5" />
          </ToolButton>
        </div>
      )}
    </BubbleMenu>
  );
}

function ImageBubble({ editor }: { editor: Editor }) {
  const attrs = useEditorState({
    editor,
    selector: ({ editor: e }) => (isNodeSelected(e, "image") ? (e.state.selection as NodeSelection).node.attrs : null),
  });
  const [alt, setAlt] = useState("");
  useEffect(() => setAlt((attrs?.alt as string) ?? ""), [attrs?.alt, attrs?.src]);

  const setWidth = (width: number | null) => editor.chain().focus().updateAttributes("image", { width, height: null }).run();

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="mailImageBubble"
      options={{ placement: "bottom", offset: 8 }}
      shouldShow={({ editor: e }) => e.isEditable && isNodeSelected(e, "image")}
    >
      <div className={cn(shell, "gap-1 p-1.5")}>
        <form
          className="flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            editor.chain().focus().updateAttributes("image", { alt: alt.trim() }).run();
          }}
        >
          <Input
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
            onBlur={() => editor.commands.updateAttributes("image", { alt: alt.trim() })}
            placeholder="Alt text (describes the image)"
            aria-label="Alt text"
            className="h-7 w-48 text-xs"
          />
        </form>
        <ToolSeparator />
        {[
          ["S", 160],
          ["M", 320],
          ["L", 480],
        ].map(([label, w]) => (
          <ToolButton key={label} label={`${w}px wide`} onClick={() => setWidth(w as number)} active={attrs?.width === w}>
            <span className="text-[11px] font-semibold">{label}</span>
          </ToolButton>
        ))}
        <ToolButton label="Original size (fits the message)" onClick={() => setWidth(null)} active={!attrs?.width}>
          <span className="text-[11px] font-semibold">Auto</span>
        </ToolButton>
        <ToolSeparator />
        <ToolButton label="Remove image" onClick={() => editor.chain().focus().deleteSelection().run()}>
          <Trash2 className="h-3.5 w-3.5" />
        </ToolButton>
      </div>
    </BubbleMenu>
  );
}

export function MailBubbleMenus() {
  const { editor, readOnly } = useHtmlEditor();
  if (!editor || readOnly) return null;
  return (
    <>
      <TextBubble editor={editor} />
      <LinkBubble editor={editor} />
      <ImageBubble editor={editor} />
    </>
  );
}

