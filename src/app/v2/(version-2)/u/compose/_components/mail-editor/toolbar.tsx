"use client";

import React from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  CheckSquare,
  ChevronDown,
  Code,
  Code2,
  Highlighter,
  ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  MoreHorizontal,
  Paperclip,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Subscript as SubIcon,
  Superscript as SupIcon,
  Table as TableIcon,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useHtmlEditor } from "./mail-editor";
import { ColorGrid, HIGHLIGHT_COLORS, TEXT_COLORS, Tip, ToolButton, ToolSeparator, formatShortcut } from "./toolbar-parts";
import { LinkForm } from "./link-form";
import { AiToolsMenu } from "./ai/ai-tools-menu";
import { DictationButton } from "./dictation-button";
import { COMPOSE_FONTS } from "@/lib/mail/compose-fonts";

export const FONTS: readonly string[] = COMPOSE_FONTS;
export const FONT_SIZES = ["10px", "12px", "13px", "14px", "15px", "16px", "18px", "20px", "24px", "28px", "32px"];

const BLOCK_TYPES = [
  { id: "p", label: "Normal text", className: "text-xs" },
  { id: "h1", label: "Heading 1", className: "text-base font-bold", shortcut: "Mod-Alt-1" },
  { id: "h2", label: "Heading 2", className: "text-sm font-bold", shortcut: "Mod-Alt-2" },
  { id: "h3", label: "Heading 3", className: "text-xs font-bold", shortcut: "Mod-Alt-3" },
] as const;

function selectToolbarState({ editor }: { editor: Editor }) {
  const style = editor.getAttributes("textStyle");
  return {
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    underline: editor.isActive("underline"),
    strike: editor.isActive("strike"),
    code: editor.isActive("code"),
    codeBlock: editor.isActive("codeBlock"),
    blockquote: editor.isActive("blockquote"),
    bulletList: editor.isActive("bulletList"),
    orderedList: editor.isActive("orderedList"),
    taskList: editor.isActive("taskList"),
    link: editor.isActive("link"),
    table: editor.isActive("table"),
    sub: editor.isActive("subscript"),
    sup: editor.isActive("superscript"),
    block: editor.isActive("heading", { level: 1 }) ? "h1" : editor.isActive("heading", { level: 2 }) ? "h2" : editor.isActive("heading", { level: 3 }) ? "h3" : "p",
    align: (["center", "right", "justify"] as const).find((a) => editor.isActive({ textAlign: a })) ?? "left",
    color: (style.color as string | undefined) ?? null,
    fontFamily: (style.fontFamily as string | undefined) ?? null,
    fontSize: (style.fontSize as string | undefined) ?? null,
    highlight: (editor.getAttributes("highlight").color as string | undefined) ?? (editor.isActive("highlight") ? "#fef08a" : null),
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
  };
}

const ALIGN_ICON = { left: AlignLeft, center: AlignCenter, right: AlignRight, justify: AlignJustify } as const;

export interface MailToolbarProps {
  className?: string;
  hideAttachments?: boolean;
}

export const MailToolbar: React.FC<MailToolbarProps> = ({ className, hideAttachments = false }) => {
  const { editor, compact, readOnly, pickFiles, pickImage, attachments, linkEditor, setLinkEditor, fontFamily: defaultFont, fontSize: defaultSize } = useHtmlEditor();
  const state = useEditorState({ editor, selector: (ctx) => (ctx.editor ? selectToolbarState({ editor: ctx.editor }) : null) });
  if (!editor || !state || readOnly) return null;

  const chain = () => editor.chain().focus();
  const AlignIcon = ALIGN_ICON[state.align as keyof typeof ALIGN_ICON] ?? AlignLeft;

  const setBlock = (id: (typeof BLOCK_TYPES)[number]["id"]) => {
    if (id === "p") chain().setParagraph().run();
    else chain().setHeading({ level: Number(id.slice(1)) as 1 | 2 | 3 }).run();
  };

  const linkButton = (
    <Popover open={linkEditor === "toolbar"} onOpenChange={(open) => setLinkEditor(open ? "toolbar" : null)}>
      <PopoverTrigger asChild>
        <ToolButton label="Link" shortcut="Mod-k" active={state.link}>
          <Link2 className="h-4 w-4" />
        </ToolButton>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-3" onOpenAutoFocus={(e) => e.preventDefault()}>
        <LinkForm editor={editor} withText onDone={() => setLinkEditor(null)} />
      </PopoverContent>
    </Popover>
  );

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className={cn(
        "scrollbar-none flex shrink-0 select-none items-center gap-0.5 overflow-x-auto border-b border-border/60 bg-muted/30 px-2 py-1 text-muted-foreground",
        className
      )}
    >
      {!compact && (
        <>
          <ToolButton label="Undo" shortcut="Mod-z" disabled={!state.canUndo} onClick={() => chain().undo().run()}>
            <Undo2 className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Redo" shortcut="Mod-Shift-z" disabled={!state.canRedo} onClick={() => chain().redo().run()}>
            <Redo2 className="h-4 w-4" />
          </ToolButton>
          <ToolSeparator />

          <DropdownMenu>
            <Tip label="Text style">
              <DropdownMenuTrigger asChild>
                <button type="button" onMouseDown={(e) => e.preventDefault()} className="flex h-[30px] shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium hover:bg-muted/70 hover:text-foreground">
                  <span className="w-[74px] truncate text-left">{BLOCK_TYPES.find((b) => b.id === state.block)?.label}</span>
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="start" className="w-48" onCloseAutoFocus={(e) => e.preventDefault()}>
              {BLOCK_TYPES.map((b) => (
                <DropdownMenuItem key={b.id} onClick={() => setBlock(b.id)} className={cn("justify-between", state.block === b.id && "bg-accent")}>
                  <span className={b.className}>{b.label}</span>
                  {"shortcut" in b && <span className="text-[10px] text-muted-foreground">{formatShortcut(b.shortcut)}</span>}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <Tip label="Font">
              <DropdownMenuTrigger asChild>
                <button type="button" onMouseDown={(e) => e.preventDefault()} className="flex h-[30px] shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium hover:bg-muted/70 hover:text-foreground">
                  <span className="w-[68px] truncate text-left" style={{ fontFamily: state.fontFamily ?? defaultFont }}>
                    {state.fontFamily ?? defaultFont}
                  </span>
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="start" className="max-h-80 w-48 overflow-y-auto" onCloseAutoFocus={(e) => e.preventDefault()}>
              <DropdownMenuItem onClick={() => chain().unsetFontFamily().run()} className="text-xs text-muted-foreground">
                Default ({defaultFont})
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {FONTS.map((f) => (
                <DropdownMenuItem key={f} onClick={() => chain().setFontFamily(f).run()} className={cn("text-xs", state.fontFamily === f && "bg-accent")}>
                  <span style={{ fontFamily: f }}>{f}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <Tip label="Size">
              <DropdownMenuTrigger asChild>
                <button type="button" onMouseDown={(e) => e.preventDefault()} className="flex h-[30px] shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium tabular-nums hover:bg-muted/70 hover:text-foreground">
                  <span className="w-7 text-left">{(state.fontSize ?? defaultSize ?? "14px").replace("px", "")}</span>
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="start" className="w-28" onCloseAutoFocus={(e) => e.preventDefault()}>
              <DropdownMenuItem onClick={() => chain().unsetFontSize().run()} className="text-xs text-muted-foreground">
                Default
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {FONT_SIZES.map((s) => (
                <DropdownMenuItem key={s} onClick={() => chain().setFontSize(s).run()} className={cn("text-xs tabular-nums", state.fontSize === s && "bg-accent")}>
                  {s.replace("px", "")}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <ToolSeparator />
        </>
      )}

      <ToolButton label="Bold" shortcut="Mod-b" active={state.bold} onClick={() => chain().toggleBold().run()}>
        <Bold className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Italic" shortcut="Mod-i" active={state.italic} onClick={() => chain().toggleItalic().run()}>
        <Italic className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Underline" shortcut="Mod-u" active={state.underline} onClick={() => chain().toggleUnderline().run()}>
        <UnderlineIcon className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Strikethrough" shortcut="Mod-Shift-s" active={state.strike} onClick={() => chain().toggleStrike().run()}>
        <Strikethrough className="h-4 w-4" />
      </ToolButton>

      <Popover>
        <Tip label="Text colour">
          <PopoverTrigger asChild>
            <button type="button" aria-label="Text colour" onMouseDown={(e) => e.preventDefault()} className="flex h-[30px] w-[30px] shrink-0 flex-col items-center justify-center rounded-md hover:bg-muted/70 hover:text-foreground">
              <Baseline className="h-4 w-4" />
              <span className="-mt-0.5 h-[3px] w-4 rounded-full" style={{ backgroundColor: state.color ?? "currentColor" }} />
            </button>
          </PopoverTrigger>
        </Tip>
        <PopoverContent align="start" className="w-56 p-3" onOpenAutoFocus={(e) => e.preventDefault()}>
          <ColorGrid colors={TEXT_COLORS} value={state.color} clearLabel="Default colour" onPick={(c) => chain().setColor(c).run()} onClear={() => chain().unsetColor().run()} />
        </PopoverContent>
      </Popover>
      <Popover>
        <Tip label="Highlight" shortcut="Mod-Shift-h">
          <PopoverTrigger asChild>
            <button type="button" aria-label="Highlight" onMouseDown={(e) => e.preventDefault()} className={cn("flex h-[30px] w-[30px] shrink-0 flex-col items-center justify-center rounded-md hover:bg-muted/70 hover:text-foreground", state.highlight && "text-foreground")}>
              <Highlighter className="h-4 w-4" />
              <span className="-mt-0.5 h-[3px] w-4 rounded-full" style={{ backgroundColor: state.highlight ?? "transparent" }} />
            </button>
          </PopoverTrigger>
        </Tip>
        <PopoverContent align="start" className="w-56 p-3" onOpenAutoFocus={(e) => e.preventDefault()}>
          <ColorGrid colors={HIGHLIGHT_COLORS} value={state.highlight} clearLabel="No highlight" onPick={(c) => chain().setHighlight({ color: c }).run()} onClear={() => chain().unsetHighlight().run()} />
        </PopoverContent>
      </Popover>
      <ToolSeparator />

      <ToolButton label="Bulleted list" shortcut="Mod-Shift-8" active={state.bulletList} onClick={() => chain().toggleBulletList().run()}>
        <List className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Numbered list" shortcut="Mod-Shift-7" active={state.orderedList} onClick={() => chain().toggleOrderedList().run()}>
        <ListOrdered className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Checklist" shortcut="Mod-Shift-9" active={state.taskList} onClick={() => chain().toggleTaskList().run()}>
        <CheckSquare className="h-4 w-4" />
      </ToolButton>

      {!compact && (
        <DropdownMenu>
          <Tip label="Align">
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="Align" onMouseDown={(e) => e.preventDefault()} className="flex h-[30px] shrink-0 items-center gap-0.5 rounded-md px-1.5 hover:bg-muted/70 hover:text-foreground">
                <AlignIcon className="h-4 w-4" />
                <ChevronDown className="h-3 w-3 opacity-70" />
              </button>
            </DropdownMenuTrigger>
          </Tip>
          <DropdownMenuContent align="start" className="w-44" onCloseAutoFocus={(e) => e.preventDefault()}>
            {(Object.keys(ALIGN_ICON) as (keyof typeof ALIGN_ICON)[]).map((a) => {
              const Icon = ALIGN_ICON[a];
              const keys = { left: "Mod-Shift-l", center: "Mod-Shift-e", right: "Mod-Shift-r", justify: "Mod-Shift-j" }[a];
              return (
                <DropdownMenuItem key={a} onClick={() => chain().setTextAlign(a).run()} className={cn("justify-between text-xs capitalize", state.align === a && "bg-accent")}>
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4" /> {a}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{formatShortcut(keys)}</span>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <ToolSeparator />

      {!compact && (
        <>
          <ToolButton label="Quote" shortcut="Mod-Shift-b" active={state.blockquote} onClick={() => chain().toggleBlockquote().run()}>
            <Quote className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Inline code" shortcut="Mod-e" active={state.code} onClick={() => chain().toggleCode().run()}>
            <Code className="h-4 w-4" />
          </ToolButton>
        </>
      )}
      {linkButton}
      {!hideAttachments && (
        <>
          <ToolButton label="Insert image" onClick={pickImage}>
            <ImageIcon className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Attach files" onClick={pickFiles}>
            <Paperclip className="h-4 w-4" />
            {attachments.length > 0 && <span className="ml-0.5 text-[10px] font-semibold text-primary">{attachments.length}</span>}
          </ToolButton>
        </>
      )}

      {!compact && (
        <DropdownMenu>
          <Tip label={state.table ? "Table" : "Insert table"}>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="Table" onMouseDown={(e) => e.preventDefault()} className={cn("flex h-[30px] shrink-0 items-center gap-0.5 rounded-md px-1.5 hover:bg-muted/70 hover:text-foreground", state.table && "bg-primary/15 text-primary")}>
                <TableIcon className="h-4 w-4" />
                <ChevronDown className="h-3 w-3 opacity-70" />
              </button>
            </DropdownMenuTrigger>
          </Tip>
          <DropdownMenuContent align="start" className="w-52" onCloseAutoFocus={(e) => e.preventDefault()}>
            {!state.table ? (
              <>
                <DropdownMenuLabel className="text-[11px] text-muted-foreground">Insert table</DropdownMenuLabel>
                {[
                  [2, 2],
                  [3, 3],
                  [4, 3],
                  [5, 4],
                ].map(([rows, cols]) => (
                  <DropdownMenuItem key={`${rows}x${cols}`} onClick={() => chain().insertTable({ rows, cols, withHeaderRow: true }).run()} className="text-xs">
                    {cols} × {rows} with header
                  </DropdownMenuItem>
                ))}
              </>
            ) : (
              <>
                <DropdownMenuItem className="text-xs" onClick={() => chain().addRowBefore().run()}>Row above</DropdownMenuItem>
                <DropdownMenuItem className="text-xs" onClick={() => chain().addRowAfter().run()}>Row below</DropdownMenuItem>
                <DropdownMenuItem className="text-xs" onClick={() => chain().addColumnBefore().run()}>Column left</DropdownMenuItem>
                <DropdownMenuItem className="text-xs" onClick={() => chain().addColumnAfter().run()}>Column right</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-xs" onClick={() => chain().toggleHeaderRow().run()}>Toggle header row</DropdownMenuItem>
                <DropdownMenuItem className="text-xs" onClick={() => chain().mergeOrSplit().run()}>Merge / split cells</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-xs" onClick={() => chain().deleteRow().run()}>Delete row</DropdownMenuItem>
                <DropdownMenuItem className="text-xs" onClick={() => chain().deleteColumn().run()}>Delete column</DropdownMenuItem>
                <DropdownMenuItem className="gap-2 text-xs text-destructive focus:text-destructive" onClick={() => chain().deleteTable().run()}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete table
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      <DropdownMenu>
        <Tip label="More formatting">
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="More formatting" onMouseDown={(e) => e.preventDefault()} className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-md hover:bg-muted/70 hover:text-foreground">
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
        </Tip>
        <DropdownMenuContent align="start" className="w-56" onCloseAutoFocus={(e) => e.preventDefault()}>
          {compact && (
            <>
              <DropdownMenuItem className="gap-2 text-xs" onClick={() => chain().toggleBlockquote().run()}>
                <Quote className="h-4 w-4" /> Quote
              </DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-xs" onClick={() => chain().toggleCode().run()}>
                <Code className="h-4 w-4" /> Inline code
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuItem className="justify-between text-xs" onClick={() => chain().toggleCodeBlock().run()}>
            <span className="flex items-center gap-2">
              <Code2 className="h-4 w-4" /> Code block
            </span>
            <span className="text-[10px] text-muted-foreground">{formatShortcut("Mod-Alt-c")}</span>
          </DropdownMenuItem>
          <DropdownMenuItem className="justify-between text-xs" onClick={() => chain().toggleSubscript().run()}>
            <span className="flex items-center gap-2">
              <SubIcon className="h-4 w-4" /> Subscript
            </span>
            <span className="text-[10px] text-muted-foreground">{formatShortcut("Mod-,")}</span>
          </DropdownMenuItem>
          <DropdownMenuItem className="justify-between text-xs" onClick={() => chain().toggleSuperscript().run()}>
            <span className="flex items-center gap-2">
              <SupIcon className="h-4 w-4" /> Superscript
            </span>
            <span className="text-[10px] text-muted-foreground">{formatShortcut("Mod-.")}</span>
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2 text-xs" onClick={() => chain().setHorizontalRule().run()}>
            <Minus className="h-4 w-4" /> Divider
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="gap-2 text-xs" onClick={() => chain().unsetAllMarks().clearNodes().run()}>
            <RemoveFormatting className="h-4 w-4" /> Clear formatting
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <div className="ml-auto flex shrink-0 items-center gap-0.5 pl-1">
        <DictationButton />
        <AiToolsMenu />
      </div>
    </div>
  );
};
