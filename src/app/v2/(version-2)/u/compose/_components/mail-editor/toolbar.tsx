"use client";

import React, { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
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
  Type,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useHtmlEditor } from "./mail-editor";
import { ColorGrid, HIGHLIGHT_COLORS, TEXT_COLORS, Tip, ToolButton, ToolSeparator, formatShortcut } from "./toolbar-parts";
import { LinkForm } from "./link-form";
import { AiToolsMenu } from "./ai/ai-tools-menu";
import { DictationButton } from "./dictation-button";
import { InsertBookingLinkItem } from "./insert-booking-link";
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
const ALIGN_KEYS = { left: "Mod-Shift-l", center: "Mod-Shift-e", right: "Mod-Shift-r", justify: "Mod-Shift-j" } as const;
const TABLE_SIZES = [
  [2, 2],
  [3, 3],
  [4, 3],
  [5, 4],
] as const;

/**
 * One run of tools: how it looks on the bar, and the same tools as entries of the "More formatting" menu, where it
 * goes when the bar is too narrow for it. `sep`: a divider before it on the bar (never before the first one shown).
 */
interface ToolGroup {
  id: string;
  sep?: boolean;
  bar: React.ReactNode;
  menu: React.ReactNode;
}

const TRIGGER = "flex h-[30px] shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium hover:bg-muted/70 hover:text-foreground";
const ITEM = "justify-between text-xs";
const keepFocus = (e: React.MouseEvent) => e.preventDefault();

/** A menu entry with an icon, its shortcut on the right, highlighted while on. */
function MenuTool({ icon: Icon, label, shortcut, active, disabled, onSelect }: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <DropdownMenuItem className={cn(ITEM, active && "bg-accent")} disabled={disabled} onClick={onSelect}>
      <span className="flex items-center gap-2">
        <Icon className="h-4 w-4" /> {label}
      </span>
      {shortcut && <span className="text-[10px] text-muted-foreground">{formatShortcut(shortcut)}</span>}
    </DropdownMenuItem>
  );
}

export interface MailToolbarProps {
  className?: string;
  hideAttachments?: boolean;
}

export const MailToolbar: React.FC<MailToolbarProps> = ({ className, hideAttachments = false }) => {
  const { editor, compact, readOnly, pickFiles, pickImage, attachments, linkEditor, setLinkEditor, fontFamily: defaultFont, fontSize: defaultSize } = useHtmlEditor();
  const state = useEditorState({ editor, selector: (ctx) => (ctx.editor ? selectToolbarState({ editor: ctx.editor }) : null) });

  // ─── Overflow: the bar shows the groups that fit, in order; the rest are entries of "More formatting" ───
  // No scrolling: a wide (expanded) composer shows every tool, a narrow one moves them from the right end into the menu
  const barRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLSpanElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const widths = useRef(new Map<string, number>());
  // Which groups exist depends only on these; a fit counted for another set is not used (all are laid out again)
  const layoutKey = `${compact ? "compact" : "full"}:${hideAttachments ? "no-files" : "files"}`;
  const layoutKeyRef = useRef(layoutKey);
  const [counted, setCounted] = useState({ key: "", fit: Infinity });
  const fit = counted.key === layoutKey ? counted.fit : Infinity;

  const measure = useCallback(() => {
    const bar = barRef.current;
    if (!bar) return;
    const els = Array.from(bar.querySelectorAll<HTMLElement>(":scope > [data-group]"));
    // Widths of the groups on the bar now; a group in the menu keeps the width it had when last shown
    for (const el of els) if (el.dataset.overflow !== "true") widths.current.set(el.dataset.group!, el.offsetWidth);
    const css = getComputedStyle(bar);
    const gap = parseFloat(css.columnGap) || 0;
    // "More formatting" and the right-hand tools (dictation, AI) always stay: what is left is for the groups
    const fixed = (moreRef.current?.offsetWidth ?? 0) + (rightRef.current?.offsetWidth ?? 0) + gap * 2;
    const room = bar.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - fixed;
    let used = 0;
    let shown = 0;
    for (const el of els) {
      const width = widths.current.get(el.dataset.group!);
      if (width === undefined || used + width + gap > room) break;
      used += width + gap;
      shown++;
    }
    const next = shown >= els.length ? Infinity : shown;
    const key = layoutKeyRef.current;
    setCounted((prev) => (prev.key === key && prev.fit === next ? prev : { key, fit: next }));
  }, []);

  // Before paint (no flicker), and again when a group's width can change (attachment count, font, size, style)
  useLayoutEffect(() => {
    layoutKeyRef.current = layoutKey;
    measure();
  }, [measure, layoutKey, fit, state?.fontFamily, state?.fontSize, state?.block, attachments.length]);

  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(bar);
    if (rightRef.current) observer.observe(rightRef.current);
    return () => observer.disconnect();
  }, [measure, editor, readOnly]);

  if (!editor || !state || readOnly) return null;

  const chain = () => editor.chain().focus();
  const AlignIcon = ALIGN_ICON[state.align as keyof typeof ALIGN_ICON] ?? AlignLeft;
  const blockLabel = BLOCK_TYPES.find((b) => b.id === state.block)?.label;

  const setBlock = (id: (typeof BLOCK_TYPES)[number]["id"]) => {
    if (id === "p") chain().setParagraph().run();
    else chain().setHeading({ level: Number(id.slice(1)) as 1 | 2 | 3 }).run();
  };

  // ─── The same choices on the bar and in the menu ───
  const blockItems = BLOCK_TYPES.map((b) => (
    <DropdownMenuItem key={b.id} onClick={() => setBlock(b.id)} className={cn("justify-between", state.block === b.id && "bg-accent")}>
      <span className={b.className}>{b.label}</span>
      {"shortcut" in b && <span className="text-[10px] text-muted-foreground">{formatShortcut(b.shortcut)}</span>}
    </DropdownMenuItem>
  ));
  const fontItems = (
    <>
      <DropdownMenuItem onClick={() => chain().unsetFontFamily().run()} className="text-xs text-muted-foreground">
        Default ({defaultFont})
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      {FONTS.map((f) => (
        <DropdownMenuItem key={f} onClick={() => chain().setFontFamily(f).run()} className={cn("text-xs", state.fontFamily === f && "bg-accent")}>
          <span style={{ fontFamily: f }}>{f}</span>
        </DropdownMenuItem>
      ))}
    </>
  );
  const sizeItems = (
    <>
      <DropdownMenuItem onClick={() => chain().unsetFontSize().run()} className="text-xs text-muted-foreground">
        Default
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      {FONT_SIZES.map((s) => (
        <DropdownMenuItem key={s} onClick={() => chain().setFontSize(s).run()} className={cn("text-xs tabular-nums", state.fontSize === s && "bg-accent")}>
          {s.replace("px", "")}
        </DropdownMenuItem>
      ))}
    </>
  );
  const alignItems = (Object.keys(ALIGN_ICON) as (keyof typeof ALIGN_ICON)[]).map((a) => (
    <MenuTool key={a} icon={ALIGN_ICON[a]} label={a[0].toUpperCase() + a.slice(1)} shortcut={ALIGN_KEYS[a]} active={state.align === a} onSelect={() => chain().setTextAlign(a).run()} />
  ));
  const tableItems = !state.table ? (
    <>
      <DropdownMenuLabel className="text-[11px] text-muted-foreground">Insert table</DropdownMenuLabel>
      {TABLE_SIZES.map(([rows, cols]) => (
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
  );
  const textColorGrid = (
    <ColorGrid colors={TEXT_COLORS} value={state.color} clearLabel="Default colour" onPick={(c) => chain().setColor(c).run()} onClear={() => chain().unsetColor().run()} />
  );
  const highlightGrid = (
    <ColorGrid colors={HIGHLIGHT_COLORS} value={state.highlight} clearLabel="No highlight" onPick={(c) => chain().setHighlight({ color: c }).run()} onClear={() => chain().unsetHighlight().run()} />
  );
  const sub = (icon: React.ReactNode, label: string, content: React.ReactNode, contentClass = "w-48") => (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger className="gap-2 text-xs">
        {icon} {label}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className={contentClass}>{content}</DropdownMenuSubContent>
    </DropdownMenuSub>
  );

  const groups: ToolGroup[] = [];
  if (!compact) {
    groups.push(
      {
        id: "history",
        bar: (
          <>
            <ToolButton label="Undo" shortcut="Mod-z" disabled={!state.canUndo} onClick={() => chain().undo().run()}>
              <Undo2 className="h-4 w-4" />
            </ToolButton>
            <ToolButton label="Redo" shortcut="Mod-Shift-z" disabled={!state.canRedo} onClick={() => chain().redo().run()}>
              <Redo2 className="h-4 w-4" />
            </ToolButton>
          </>
        ),
        menu: (
          <>
            <MenuTool icon={Undo2} label="Undo" shortcut="Mod-z" disabled={!state.canUndo} onSelect={() => chain().undo().run()} />
            <MenuTool icon={Redo2} label="Redo" shortcut="Mod-Shift-z" disabled={!state.canRedo} onSelect={() => chain().redo().run()} />
          </>
        ),
      },
      {
        id: "block",
        sep: true,
        bar: (
          <DropdownMenu>
            <Tip label="Text style">
              <DropdownMenuTrigger asChild>
                <button type="button" onMouseDown={keepFocus} className={TRIGGER}>
                  <span className="w-[74px] truncate text-left">{blockLabel}</span>
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="start" className="w-48" onCloseAutoFocus={(e) => e.preventDefault()}>
              {blockItems}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
        menu: sub(<Type className="h-4 w-4" />, `Text style: ${blockLabel}`, blockItems),
      },
      {
        id: "font",
        bar: (
          <DropdownMenu>
            <Tip label="Font">
              <DropdownMenuTrigger asChild>
                <button type="button" onMouseDown={keepFocus} className={TRIGGER}>
                  <span className="w-[68px] truncate text-left" style={{ fontFamily: state.fontFamily ?? defaultFont }}>
                    {state.fontFamily ?? defaultFont}
                  </span>
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="start" className="max-h-80 w-48 overflow-y-auto" onCloseAutoFocus={(e) => e.preventDefault()}>
              {fontItems}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
        menu: sub(<Type className="h-4 w-4" />, `Font: ${state.fontFamily ?? defaultFont}`, fontItems, "max-h-80 w-48 overflow-y-auto"),
      },
      {
        id: "size",
        bar: (
          <DropdownMenu>
            <Tip label="Size">
              <DropdownMenuTrigger asChild>
                <button type="button" onMouseDown={keepFocus} className={cn(TRIGGER, "tabular-nums")}>
                  <span className="w-7 text-left">{(state.fontSize ?? defaultSize ?? "14px").replace("px", "")}</span>
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="start" className="w-28" onCloseAutoFocus={(e) => e.preventDefault()}>
              {sizeItems}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
        menu: sub(<Type className="h-4 w-4" />, `Size: ${(state.fontSize ?? defaultSize ?? "14px").replace("px", "")}`, sizeItems, "w-28"),
      },
    );
  }

  groups.push(
    {
      id: "marks",
      sep: true,
      bar: (
        <>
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
        </>
      ),
      menu: (
        <>
          <MenuTool icon={Bold} label="Bold" shortcut="Mod-b" active={state.bold} onSelect={() => chain().toggleBold().run()} />
          <MenuTool icon={Italic} label="Italic" shortcut="Mod-i" active={state.italic} onSelect={() => chain().toggleItalic().run()} />
          <MenuTool icon={UnderlineIcon} label="Underline" shortcut="Mod-u" active={state.underline} onSelect={() => chain().toggleUnderline().run()} />
          <MenuTool icon={Strikethrough} label="Strikethrough" shortcut="Mod-Shift-s" active={state.strike} onSelect={() => chain().toggleStrike().run()} />
        </>
      ),
    },
    {
      id: "colors",
      bar: (
        <>
          <Popover>
            <Tip label="Text colour">
              <PopoverTrigger asChild>
                <button type="button" aria-label="Text colour" onMouseDown={keepFocus} className="flex h-[30px] w-[30px] shrink-0 flex-col items-center justify-center rounded-md hover:bg-muted/70 hover:text-foreground">
                  <Baseline className="h-4 w-4" />
                  <span className="-mt-0.5 h-[3px] w-4 rounded-full" style={{ backgroundColor: state.color ?? "currentColor" }} />
                </button>
              </PopoverTrigger>
            </Tip>
            <PopoverContent align="start" className="w-56 p-3" onOpenAutoFocus={(e) => e.preventDefault()}>
              {textColorGrid}
            </PopoverContent>
          </Popover>
          <Popover>
            <Tip label="Highlight" shortcut="Mod-Shift-h">
              <PopoverTrigger asChild>
                <button type="button" aria-label="Highlight" onMouseDown={keepFocus} className={cn("flex h-[30px] w-[30px] shrink-0 flex-col items-center justify-center rounded-md hover:bg-muted/70 hover:text-foreground", state.highlight && "text-foreground")}>
                  <Highlighter className="h-4 w-4" />
                  <span className="-mt-0.5 h-[3px] w-4 rounded-full" style={{ backgroundColor: state.highlight ?? "transparent" }} />
                </button>
              </PopoverTrigger>
            </Tip>
            <PopoverContent align="start" className="w-56 p-3" onOpenAutoFocus={(e) => e.preventDefault()}>
              {highlightGrid}
            </PopoverContent>
          </Popover>
        </>
      ),
      menu: (
        <>
          {sub(<Baseline className="h-4 w-4" />, "Text colour", <div className="p-2">{textColorGrid}</div>, "w-56")}
          {sub(<Highlighter className="h-4 w-4" />, "Highlight", <div className="p-2">{highlightGrid}</div>, "w-56")}
        </>
      ),
    },
    {
      id: "lists",
      sep: true,
      bar: (
        <>
          <ToolButton label="Bulleted list" shortcut="Mod-Shift-8" active={state.bulletList} onClick={() => chain().toggleBulletList().run()}>
            <List className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Numbered list" shortcut="Mod-Shift-7" active={state.orderedList} onClick={() => chain().toggleOrderedList().run()}>
            <ListOrdered className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Checklist" shortcut="Mod-Shift-9" active={state.taskList} onClick={() => chain().toggleTaskList().run()}>
            <CheckSquare className="h-4 w-4" />
          </ToolButton>
        </>
      ),
      menu: (
        <>
          <MenuTool icon={List} label="Bulleted list" shortcut="Mod-Shift-8" active={state.bulletList} onSelect={() => chain().toggleBulletList().run()} />
          <MenuTool icon={ListOrdered} label="Numbered list" shortcut="Mod-Shift-7" active={state.orderedList} onSelect={() => chain().toggleOrderedList().run()} />
          <MenuTool icon={CheckSquare} label="Checklist" shortcut="Mod-Shift-9" active={state.taskList} onSelect={() => chain().toggleTaskList().run()} />
        </>
      ),
    },
  );

  if (!compact) {
    groups.push(
      {
        id: "align",
        bar: (
          <DropdownMenu>
            <Tip label="Align">
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="Align" onMouseDown={keepFocus} className="flex h-[30px] shrink-0 items-center gap-0.5 rounded-md px-1.5 hover:bg-muted/70 hover:text-foreground">
                  <AlignIcon className="h-4 w-4" />
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="start" className="w-44" onCloseAutoFocus={(e) => e.preventDefault()}>
              {alignItems}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
        menu: sub(<AlignIcon className="h-4 w-4" />, "Align", alignItems, "w-44"),
      },
      {
        id: "inline",
        sep: true,
        bar: (
          <>
            <ToolButton label="Quote" shortcut="Mod-Shift-b" active={state.blockquote} onClick={() => chain().toggleBlockquote().run()}>
              <Quote className="h-4 w-4" />
            </ToolButton>
            <ToolButton label="Inline code" shortcut="Mod-e" active={state.code} onClick={() => chain().toggleCode().run()}>
              <Code className="h-4 w-4" />
            </ToolButton>
          </>
        ),
        menu: (
          <>
            <MenuTool icon={Quote} label="Quote" shortcut="Mod-Shift-b" active={state.blockquote} onSelect={() => chain().toggleBlockquote().run()} />
            <MenuTool icon={Code} label="Inline code" shortcut="Mod-e" active={state.code} onSelect={() => chain().toggleCode().run()} />
          </>
        ),
      },
    );
  }

  const linkIndex = groups.length;
  const linkOnBar = linkIndex < fit;
  groups.push({
    id: "link",
    sep: compact,
    bar: (
      <Popover open={linkEditor === "toolbar" && linkOnBar} onOpenChange={(open) => setLinkEditor(open ? "toolbar" : null)}>
        <PopoverTrigger asChild>
          <ToolButton label="Link" shortcut="Mod-k" active={state.link}>
            <Link2 className="h-4 w-4" />
          </ToolButton>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 p-3" onOpenAutoFocus={(e) => e.preventDefault()}>
          <LinkForm editor={editor} withText onDone={() => setLinkEditor(null)} />
        </PopoverContent>
      </Popover>
    ),
    // After the menu has closed, or it takes the focus back from the link form
    menu: <MenuTool icon={Link2} label="Link" shortcut="Mod-k" active={state.link} onSelect={() => setTimeout(() => setLinkEditor("toolbar"), 0)} />,
  });

  if (!hideAttachments) {
    groups.push({
      id: "media",
      bar: (
        <>
          <ToolButton label="Insert image" onClick={pickImage}>
            <ImageIcon className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Attach files" onClick={pickFiles}>
            <Paperclip className="h-4 w-4" />
            {attachments.length > 0 && <span className="ml-0.5 text-[10px] font-semibold text-primary">{attachments.length}</span>}
          </ToolButton>
        </>
      ),
      menu: (
        <>
          <MenuTool icon={ImageIcon} label="Insert image" onSelect={pickImage} />
          <MenuTool icon={Paperclip} label={attachments.length > 0 ? `Attach files (${attachments.length})` : "Attach files"} onSelect={pickFiles} />
        </>
      ),
    });
  }

  if (!compact) {
    groups.push({
      id: "table",
      bar: (
        <DropdownMenu>
          <Tip label={state.table ? "Table" : "Insert table"}>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="Table" onMouseDown={keepFocus} className={cn("flex h-[30px] shrink-0 items-center gap-0.5 rounded-md px-1.5 hover:bg-muted/70 hover:text-foreground", state.table && "bg-primary/15 text-primary")}>
                <TableIcon className="h-4 w-4" />
                <ChevronDown className="h-3 w-3 opacity-70" />
              </button>
            </DropdownMenuTrigger>
          </Tip>
          <DropdownMenuContent align="start" className="w-52" onCloseAutoFocus={(e) => e.preventDefault()}>
            {tableItems}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
      menu: sub(<TableIcon className="h-4 w-4" />, state.table ? "Table" : "Insert table", tableItems, "w-52"),
    });
  }

  const overflow = groups.filter((_, i) => i >= fit);

  return (
    <div
      ref={barRef}
      role="toolbar"
      aria-label="Formatting"
      className={cn(
        "flex shrink-0 select-none items-center gap-0.5 overflow-hidden border-b border-border/60 bg-muted/30 px-2 py-1 text-muted-foreground",
        className
      )}
    >
      {groups.map((g, i) => (
        <div
          key={g.id}
          data-group={g.id}
          data-overflow={i >= fit}
          aria-hidden={i >= fit || undefined}
          className={cn("shrink-0 items-center gap-0.5", i >= fit ? "hidden" : "flex")}
        >
          {g.sep && i > 0 && <ToolSeparator />}
          {g.bar}
        </div>
      ))}

      {/* "More formatting" and the right-hand tools never leave the bar */}
      <div className="flex min-w-0 flex-1 items-center gap-0.5">
        <Popover open={linkEditor === "toolbar" && !linkOnBar} onOpenChange={(open) => !open && setLinkEditor(null)}>
          {/* The link form, when the Link button is in the menu, opens under "More formatting" */}
          <PopoverPrimitive.Anchor asChild>
            <span ref={moreRef} className="flex shrink-0">
              <DropdownMenu>
                <Tip label="More formatting">
                  <DropdownMenuTrigger asChild>
                    <button type="button" aria-label="More formatting" onMouseDown={keepFocus} className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-md hover:bg-muted/70 hover:text-foreground">
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                </Tip>
                <DropdownMenuContent align="start" className="max-h-[min(70vh,32rem)] w-56 overflow-y-auto" onCloseAutoFocus={(e) => e.preventDefault()}>
                  {overflow.map((g) => (
                    <React.Fragment key={g.id}>{g.menu}</React.Fragment>
                  ))}
                  {overflow.length > 0 && <DropdownMenuSeparator />}
                  {compact && (
                    <>
                      <MenuTool icon={Quote} label="Quote" shortcut="Mod-Shift-b" active={state.blockquote} onSelect={() => chain().toggleBlockquote().run()} />
                      <MenuTool icon={Code} label="Inline code" shortcut="Mod-e" active={state.code} onSelect={() => chain().toggleCode().run()} />
                    </>
                  )}
                  <MenuTool icon={Code2} label="Code block" shortcut="Mod-Alt-c" active={state.codeBlock} onSelect={() => chain().toggleCodeBlock().run()} />
                  <MenuTool icon={SubIcon} label="Subscript" shortcut="Mod-," active={state.sub} onSelect={() => chain().toggleSubscript().run()} />
                  <MenuTool icon={SupIcon} label="Superscript" shortcut="Mod-." active={state.sup} onSelect={() => chain().toggleSuperscript().run()} />
                  <MenuTool icon={Minus} label="Divider" onSelect={() => chain().setHorizontalRule().run()} />
                  <InsertBookingLinkItem editor={editor} />
                  <DropdownMenuSeparator />
                  <MenuTool icon={RemoveFormatting} label="Clear formatting" onSelect={() => chain().unsetAllMarks().clearNodes().run()} />
                </DropdownMenuContent>
              </DropdownMenu>
            </span>
          </PopoverPrimitive.Anchor>
          <PopoverContent align="start" className="w-80 p-3" onOpenAutoFocus={(e) => e.preventDefault()}>
            <LinkForm editor={editor} withText onDone={() => setLinkEditor(null)} />
          </PopoverContent>
        </Popover>

        <div ref={rightRef} className="ml-auto flex shrink-0 items-center gap-0.5 pl-1">
          <DictationButton />
          <AiToolsMenu />
        </div>
      </div>
    </div>
  );
};
