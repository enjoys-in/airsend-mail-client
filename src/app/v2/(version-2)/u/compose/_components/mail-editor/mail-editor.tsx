"use client";

import "./mail-editor.css";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import type { EditorView } from "@tiptap/pm/view";
import {
  CheckSquare,
  Code2,
  Heading1,
  Heading2,
  ImageIcon,
  List,
  ListOrdered,
  Minus,
  PenLine,
  Quote,
  Table as TableIcon,
  FileText,
  UploadCloud,
} from "lucide-react";
import { useAppSelector } from "@/store/hooks";
import { useSettingsStore } from "@/store/settings";
import { searchContacts } from "@/db/contacts";
import { cn } from "@/lib/utils";
import { sanitizePastedHtml } from "@/lib/mail/editor/paste-sanitizer";
import {
  AI_DRAFT_MARK,
  RAW_BLOCK_NODE,
  collectInlineImages,
  docToPlainText,
  isDocEmpty,
  serializeEmailHtml,
  type InlineImagePart,
} from "@/lib/mail/editor/email-serializer";
import { htmlToPlainText } from "@/lib/mail/editor/html-tree";
import { signatureHtml, splitMailHtml } from "@/lib/mail/editor/mail-content";
import { createMailExtensions, resolveEmoji, type MentionContact } from "./extensions";
import type { SlashItem } from "./extensions/slash-command";
import { dropImageUpload, finishImageUpload } from "./extensions/mail-image";
import { MailToolbar } from "./toolbar";
import { MailBubbleMenus } from "./bubble-menus";
import AttachmentCard from "./attachmentCard";
import { AiDraftBanner } from "./ai/ai-draft-banner";
import { AiAssistantProvider } from "./ai/ai-assistant";
import {
  attachmentPreviewUrl,
  useAttachments,
  type AttachmentWithProgress,
} from "./use-attachments";
import { useSignatures, type MailSignature } from "./use-signatures";
import { MAIL_TEMPLATES } from "./templates";
import { useMailTemplates } from "@/hooks/use-mail-tools";

export { isServerAttachmentId, type AttachmentWithProgress } from "./use-attachments";

export interface EditorContextType {
  editor: Editor | null;
  /**
   * Email-safe HTML of the message (inline styles, quote and signature included). Uploaded images
   * point at their in-app preview address: right for drafts and the local Sent copy.
   */
  getHTML: () => string;
  /**
   * What to send: the same HTML with uploaded images as `cid:` references, and those images as
   * inline parts. Their files must not also be sent as attachments.
   */
  getSendContent: () => { html: string; inline: InlineImagePart[] };
  /** Replaces the content; a quoted original or signature in `html` is kept untouched. */
  setHTML: (html: string) => void;
  /** Plain-text alternative of the whole message. */
  getPlainText: () => string;
  /** Text the writer typed: no quote, no signature. */
  getBodyText: () => string;
  /** Text of the quoted original ("" when there is none). */
  getQuoteText: () => string;
  /** True when the writer has typed nothing (quote and signature do not count). */
  isEmpty: () => boolean;
  /** True while AI text is still marked as not reviewed. */
  hasAiDrafts: () => boolean;
  /** Images in the text still uploading (they would be left out of a send). */
  pendingImageUploads: () => number;
  insertImage: (src: string, alt?: string) => void;
  insertLink: (url: string, text?: string) => void;
  /** Puts a signature above the quoted text, replacing the current one. */
  insertSignature: (html: string) => void;
  removeSignature: () => void;
  signatures: MailSignature[];
  attachments: AttachmentWithProgress[];
  setAttachments: React.Dispatch<React.SetStateAction<AttachmentWithProgress[]>>;
  handleFileUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
  removeAttachment: (id: string) => void;
  /** Opens the file picker for attachments / inline images. */
  pickFiles: () => void;
  pickImage: () => void;
  accountEmail: string;
  /** Ctrl/Cmd+Enter calls this; the send button registers its handler here. */
  submitRef: React.MutableRefObject<(() => void) | null>;
  /** Which link editor is open (Ctrl/Cmd+K, toolbar or bubble). */
  linkEditor: "toolbar" | "bubble" | null;
  setLinkEditor: (v: "toolbar" | "bubble" | null) => void;
  compact: boolean;
  readOnly: boolean;
  fontFamily: string;
  fontSize?: string;
}

const EditorContext = createContext<EditorContextType | null>(null);

export interface HtmlEditorProps {
  /** Custom toolbar (replaces the default one). */
  children?: ReactNode;
  defaultValue?: string;
  value?: string;
  placeholder?: string;
  fontFamily?: string;
  fontSize?: string;
  height?: string | number;
  className?: string;
  footerElement?: React.ReactNode;
  headerElement?: React.ReactNode;
  /** @deprecated misspelt; use toolbarPosition. */
  toolbarPoistion?: "top" | "bottom" | "none";
  toolbarPosition?: "top" | "bottom" | "none";
  sticky?: boolean;
  /** Email-safe HTML after every change. */
  onChange?: (html: string) => void;
  attachments?: AttachmentWithProgress[];
  setAttachments?: React.Dispatch<React.SetStateAction<AttachmentWithProgress[]>>;
  tabId?: number | string;
  accountEmail?: string;
  onUploadFiles?: (files: File[]) => Promise<void> | void;
  onDeleteFile?: (attachmentId: string, fileName: string) => Promise<boolean> | boolean;
  readOnly?: boolean;
  /** A contact was @mentioned (the composer adds them to Cc). */
  onMention?: (contact: MentionContact) => void;
  /** Smaller toolbar (inline reply). */
  compact?: boolean;
  /** Insert the account's default signature (and switch it when the account changes). */
  autoSignature?: boolean;
  autoFocus?: boolean;
  /** Content area max height (scrolls past it). */
  maxHeight?: string | number;
}

const AUTO_SIGNATURE_META = "mailAutoSignature";

/** Empty-looking HTML (only line breaks / spaces) is treated as no body. */
const isBlankHtml = (html: string) => !/<(img|table|hr|ul|ol)\b/i.test(html) && !htmlToPlainText(html).trim();

function loadHtml(editor: Editor, html: string) {
  const { body, quote, signature } = splitMailHtml(html || "");
  const content: JSONContent[] = [];
  // signatureHtml: drafts saved before image signatures were shown as images hold the bare data: URL
  if (signature) content.push({ type: RAW_BLOCK_NODE, attrs: { kind: "signature", html: signatureHtml(signature) } });
  if (quote) content.push({ type: RAW_BLOCK_NODE, attrs: { kind: "quote", html: quote } });
  editor.commands.setContent(isBlankHtml(body) ? "<p></p>" : body, { emitUpdate: false });
  if (content.length) {
    // Keep an empty line between the writer's text and what follows.
    const prefix: JSONContent[] = isBlankHtml(body) ? [] : [{ type: "paragraph" }];
    editor.commands.insertContentAt(editor.state.doc.content.size, [...prefix, ...content], { updateSelection: false });
  }
  editor.commands.setTextSelection(1);
}

/** Positions of the signature and the first quote among the top-level nodes. */
function rawBlocks(editor: Editor) {
  let signature: number | null = null;
  let quote: number | null = null;
  editor.state.doc.forEach((node, offset) => {
    if (node.type.name !== RAW_BLOCK_NODE) return;
    if (node.attrs.kind === "signature" && signature === null) signature = offset;
    if (node.attrs.kind === "quote" && quote === null) quote = offset;
  });
  return { signature: signature as number | null, quote: quote as number | null };
}

/** Markdown typed or pasted as plain text (headings, lists, **bold**) becomes formatting. */
function pasteMarkdown(view: EditorView, event: ClipboardEvent): boolean {
  const editor = (view.dom as HTMLElement & { editor?: Editor }).editor;
  const clipboard = event.clipboardData;
  if (!editor || !editor.isEditable || !clipboard || clipboard.getData("text/html") || editor.isActive("codeBlock") || editor.isActive("code")) return false;
  const text = clipboard.getData("text/plain");
  if (!text || !editor.markdown) return false;
  if (/^\S+$/.test(text.trim())) return false;
  // Only text that looks like Markdown: a line starting with a marker, or inline emphasis/links.
  if (!/(^|\n)\s{0,3}(#{1,6}\s|[-*+]\s|\d+[.)]\s|>\s|```|- \[[ x]\]\s)|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)/.test(text)) return false;
  const doc = editor.markdown.parse(text);
  event.preventDefault();
  const only = doc.content?.length === 1 && doc.content[0].type === "paragraph" ? doc.content[0] : undefined;
  editor.commands.insertContent(only?.content ?? doc.content ?? []);
  return true;
}

export const MailEditor: React.FC<HtmlEditorProps> = ({
  children,
  defaultValue = "",
  value,
  placeholder = "Write your message…  Type / for blocks, @ to mention, : for emoji",
  fontFamily = "Inter",
  fontSize,
  height = "200px",
  className,
  footerElement,
  headerElement,
  toolbarPoistion,
  toolbarPosition: explicitToolbarPosition,
  sticky = false,
  onChange,
  attachments: externalAttachments,
  setAttachments: externalSetAttachments,
  tabId,
  accountEmail: explicitAccountEmail,
  onUploadFiles,
  onDeleteFile,
  readOnly = false,
  onMention,
  compact = false,
  autoSignature = false,
  autoFocus = false,
  maxHeight,
}) => {
  const toolbarPos = explicitToolbarPosition || toolbarPoistion || "top";
  const reduxAccount = useAppSelector((state) => state.accounts.currAccount);
  const accountEmail = explicitAccountEmail || reduxAccount?.email || "";
  const currentTabId = tabId?.toString() ?? "default";

  const { attachments, setAttachments, uploadFiles, addFiles, handleFileUpload, cancelUpload, removeAttachment } = useAttachments({
    attachments: externalAttachments,
    setAttachments: externalSetAttachments,
    accountEmail,
    tabId: currentTabId,
    onUploadFiles,
    onDeleteFile,
  });
  const { signatures, defaultSignature, loaded: signaturesLoaded, account: signaturesAccount } = useSignatures(accountEmail);
  // The mailbox's saved templates, offered first in the "/" menu (the composer's Templates menu fills placeholders)
  const { items: savedTemplates } = useMailTemplates({ enabled: !readOnly });

  const [isDragOver, setIsDragOver] = useState(false);
  const [linkEditor, setLinkEditor] = useState<"toolbar" | "bubble" | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const submitRef = useRef<(() => void) | null>(null);

  // The editor is created once; everything it calls back into goes through refs.
  // Settings, Appearance: "Reading & text direction" (composing.text_direction), for the editor and the sent mail
  const direction: "rtl" | "ltr" = useSettingsStore((s) => s.settings?.composing?.text_direction) === "rtl" ? "rtl" : "ltr";
  const live = useRef({ accountEmail, onMention, onChange, fontFamily, fontSize, uploadFiles, addFiles, signatures, direction, savedTemplates });
  useEffect(() => {
    live.current = { accountEmail, onMention, onChange, fontFamily, fontSize, uploadFiles, addFiles, signatures, direction, savedTemplates };
  });

  const editorRef = useRef<Editor | null>(null);

  const serialize = useCallback((editor: Editor) => {
    const { fontFamily: ff, fontSize: fs, direction: dir } = live.current;
    return serializeEmailHtml(editor.getJSON(), { fontFamily: ff, fontSize: fs, resolveEmoji, direction: dir });
  }, []);

  const insertInlineImages = useCallback((files: File[], at?: number) => {
    const editor = editorRef.current;
    if (!editor) return;
    let pos = at;
    for (const file of files) {
      const uploadId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const blob = URL.createObjectURL(file);
      const alt = file.name.replace(/\.[^.]+$/, "");
      const node = { type: "image", attrs: { src: blob, alt, uploadId } };
      if (pos !== undefined) editor.chain().focus().insertContentAt(pos, node).run();
      else editor.chain().focus().insertContent(node).run();
      pos = undefined;
      live.current.uploadFiles([file], {
        track: false,
        onUploaded: (_f, _local, fileId) => {
          finishImageUpload(editor, uploadId, attachmentPreviewUrl(fileId), fileId);
          live.current.onChange?.(serialize(editor));
        },
        onFailed: () => dropImageUpload(editor, uploadId),
      });
    }
  }, [serialize]);

  const slashItems = useCallback((): SlashItem[] => {
    const sigs = live.current.signatures;
    const items: SlashItem[] = [
      { id: "h1", title: "Heading 1", icon: Heading1, keywords: ["title", "h1"], run: (e, r) => e.chain().focus().deleteRange(r).setNode("heading", { level: 1 }).run() },
      { id: "h2", title: "Heading 2", icon: Heading2, keywords: ["subtitle", "h2"], run: (e, r) => e.chain().focus().deleteRange(r).setNode("heading", { level: 2 }).run() },
      { id: "bullet", title: "Bulleted list", icon: List, keywords: ["ul", "bullets"], run: (e, r) => e.chain().focus().deleteRange(r).toggleBulletList().run() },
      { id: "ordered", title: "Numbered list", icon: ListOrdered, keywords: ["ol", "numbers"], run: (e, r) => e.chain().focus().deleteRange(r).toggleOrderedList().run() },
      { id: "checklist", title: "Checklist", description: "List with checkboxes", icon: CheckSquare, keywords: ["todo", "task"], run: (e, r) => e.chain().focus().deleteRange(r).toggleTaskList().run() },
      { id: "table", title: "Table", description: "3 × 3 with a header row", icon: TableIcon, keywords: ["grid"], run: (e, r) => e.chain().focus().deleteRange(r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
      { id: "image", title: "Image", description: "Upload and place inline", icon: ImageIcon, keywords: ["picture", "photo"], run: (e, r) => { e.chain().focus().deleteRange(r).run(); imageInputRef.current?.click(); } },
      { id: "quote", title: "Quote", icon: Quote, keywords: ["blockquote"], run: (e, r) => e.chain().focus().deleteRange(r).toggleBlockquote().run() },
      { id: "code", title: "Code block", icon: Code2, keywords: ["pre", "snippet"], run: (e, r) => e.chain().focus().deleteRange(r).toggleCodeBlock().run() },
      { id: "divider", title: "Divider", description: "Horizontal line", icon: Minus, keywords: ["hr", "line", "separator"], run: (e, r) => e.chain().focus().deleteRange(r).setHorizontalRule().run() },
      ...live.current.savedTemplates.map((t) => ({
        id: `saved-template-${t.id}`,
        title: `Template: ${t.name}`,
        description: t.subject || "Saved template",
        icon: FileText,
        keywords: ["template", t.name],
        run: (e: Editor, r: { from: number; to: number }) => e.chain().focus().deleteRange(r).insertContent(t.body).run(),
      })),
      ...MAIL_TEMPLATES.map((t) => ({
        id: `template-${t.id}`,
        title: `Template: ${t.title}`,
        description: t.description,
        icon: FileText,
        keywords: ["template", t.title],
        run: (e: Editor, r: { from: number; to: number }) => e.chain().focus().deleteRange(r).insertContent(t.html).run(),
      })),
      ...sigs.map((s) => ({
        id: `signature-${s.key}`,
        title: `Signature: ${s.name}`,
        description: s.isDefault ? "Default signature" : "Insert above quoted text",
        icon: PenLine,
        keywords: ["signature", s.name],
        run: (e: Editor, r: { from: number; to: number }) => {
          e.chain().focus().deleteRange(r).run();
          insertSignatureRef.current(s.html);
        },
      })),
    ];
    return items;
  }, []);

  const insertSignatureRef = useRef<(html: string) => void>(() => {});

  const extensions = useMemo(
    () =>
      createMailExtensions({
        placeholder,
        searchContacts: async (query) => {
          const rows = await searchContacts(live.current.accountEmail, query, 8);
          return rows.map((c) => ({ id: c.email, label: c.name || c.email }));
        },
        onMention: (contact) => live.current.onMention?.(contact),
        slashItems,
        onSubmit: () => submitRef.current?.(),
        onLinkShortcut: () => {
          const editor = editorRef.current;
          if (!editor) return;
          setLinkEditor(editor.state.selection.empty && !editor.isActive("link") ? "toolbar" : "bubble");
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const editor = useEditor({
    extensions,
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editable: !readOnly,
    autofocus: autoFocus ? "start" : false,
    editorProps: {
      attributes: {
        class: "mail-editor-content focus:outline-none",
        spellcheck: "true",
        "aria-label": "Message body",
      },
      transformPastedHTML: (html) => sanitizePastedHtml(html),
      handlePaste: (view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
        if (files.length > 0) {
          event.preventDefault();
          insertInlineImages(files);
          return true;
        }
        return pasteMarkdown(view, event);
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false;
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (files.length === 0) return false;
        event.preventDefault();
        setIsDragOver(false);
        const images = files.filter((f) => f.type.startsWith("image/"));
        const others = files.filter((f) => !f.type.startsWith("image/"));
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        if (images.length) insertInlineImages(images, at);
        if (others.length) void live.current.addFiles(others);
        return true;
      },
    },
    onCreate: ({ editor }) => {
      editorRef.current = editor;
      loadHtml(editor, value ?? defaultValue);
    },
    onUpdate: ({ editor, transaction }) => {
      // A signature added on open is not an edit: it must not make an untouched message a draft.
      if (transaction.getMeta(AUTO_SIGNATURE_META)) return;
      live.current.onChange?.(serialize(editor));
    },
    onDestroy: () => {
      editorRef.current = null;
    },
  });

  // A changed `value`/`defaultValue` (e.g. switching reply ↔ forward) replaces the content.
  const loadedFrom = useRef<string | null>(null);
  useEffect(() => {
    if (!editor) return;
    const next = value ?? defaultValue;
    if (loadedFrom.current === null) {
      loadedFrom.current = next;
      return;
    }
    if (next === loadedFrom.current) return;
    loadedFrom.current = next;
    if (value !== undefined && serialize(editor) === value) return;
    loadHtml(editor, next);
  }, [editor, value, defaultValue, serialize]);

  useEffect(() => {
    editor?.setEditable(!readOnly);
  }, [editor, readOnly]);

  const insertSignature = useCallback(
    (html: string, auto = false) => {
      if (!editor) return;
      const { signature, quote } = rawBlocks(editor);
      const attrs = { kind: "signature", html };
      if (signature !== null) {
        const tr = editor.state.tr.setNodeMarkup(signature, undefined, attrs);
        if (auto) tr.setMeta(AUTO_SIGNATURE_META, true).setMeta("addToHistory", false);
        editor.view.dispatch(tr);
        return;
      }
      const at = quote ?? editor.state.doc.content.size;
      const before = editor.state.doc.resolve(at).nodeBefore;
      const needsGap = before && !(before.type.name === "paragraph" && before.content.size === 0);
      editor
        .chain()
        .command(({ tr }) => {
          if (auto) tr.setMeta(AUTO_SIGNATURE_META, true).setMeta("addToHistory", false);
          return true;
        })
        .insertContentAt(at, [...(needsGap ? [{ type: "paragraph" }] : []), { type: RAW_BLOCK_NODE, attrs }], { updateSelection: false })
        .run();
    },
    [editor]
  );
  useEffect(() => {
    insertSignatureRef.current = insertSignature;
  }, [insertSignature]);

  const removeSignature = useCallback(() => {
    if (!editor) return;
    const { signature } = rawBlocks(editor);
    if (signature === null) return;
    const node = editor.state.doc.nodeAt(signature);
    if (node) editor.view.dispatch(editor.state.tr.delete(signature, signature + node.nodeSize));
  }, [editor]);

  // Default signature on open, and the new account's signature when the From address changes.
  const signatureFor = useRef<string | null>(null);
  useEffect(() => {
    if (!editor || !signaturesLoaded || signaturesAccount !== accountEmail) return;
    const previous = signatureFor.current;
    if (previous === accountEmail) return;
    signatureFor.current = accountEmail;
    const has = rawBlocks(editor).signature !== null;
    if (previous === null) {
      // First load: only add one when the message has none (drafts keep theirs).
      if (autoSignature && !has && defaultSignature) insertSignature(defaultSignature.html, true);
      return;
    }
    if (!has && !autoSignature) return;
    const next = defaultSignature ?? (has ? signatures[0] : undefined);
    if (next) insertSignature(next.html);
    else removeSignature();
  }, [editor, signaturesLoaded, signaturesAccount, accountEmail, autoSignature, defaultSignature, signatures, insertSignature, removeSignature]);

  const ctx = useMemo<EditorContextType>(
    () => ({
      editor,
      getHTML: () => (editor ? serialize(editor) : ""),
      getSendContent: () => {
        if (!editor) return { html: "", inline: [] };
        const json = editor.getJSON();
        const { parts, map } = collectInlineImages(json);
        const { fontFamily: ff, fontSize: fs, direction: dir } = live.current;
        return { html: serializeEmailHtml(json, { fontFamily: ff, fontSize: fs, resolveEmoji, inlineImages: map, direction: dir }), inline: parts };
      },
      setHTML: (html: string) => {
        if (!editor) return;
        loadHtml(editor, html);
        live.current.onChange?.(serialize(editor));
      },
      getPlainText: () => (editor ? docToPlainText(editor.getJSON(), { resolveEmoji }) : ""),
      getBodyText: () => {
        if (!editor) return "";
        const json = editor.getJSON();
        return docToPlainText({ ...json, content: (json.content ?? []).filter((n) => n.type !== RAW_BLOCK_NODE) }, { resolveEmoji });
      },
      getQuoteText: () => {
        if (!editor) return "";
        const parts: string[] = [];
        editor.state.doc.forEach((node) => {
          if (node.type.name === RAW_BLOCK_NODE && node.attrs.kind === "quote") parts.push(htmlToPlainText(node.attrs.html));
        });
        return parts.join("\n\n");
      },
      isEmpty: () => (editor ? isDocEmpty(editor.getJSON()) : true),
      hasAiDrafts: () => {
        if (!editor) return false;
        let found = false;
        editor.state.doc.descendants((node) => {
          if (found) return false;
          if (node.marks.some((m) => m.type.name === AI_DRAFT_MARK)) found = true;
          return true;
        });
        return found;
      },
      pendingImageUploads: () => {
        if (!editor) return 0;
        let n = 0;
        editor.state.doc.descendants((node) => {
          if (node.type.name === "image" && node.attrs.uploadId) n++;
          return true;
        });
        return n;
      },
      insertImage: (src: string, alt?: string) => {
        editor?.chain().focus().setImage({ src, alt: alt ?? "" }).run();
      },
      insertLink: (url: string, text?: string) => {
        if (!editor) return;
        if (editor.state.selection.empty) {
          editor
            .chain()
            .focus()
            .insertContent({ type: "text", text: text || url, marks: [{ type: "link", attrs: { href: url } }] })
            .run();
        } else {
          editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
        }
      },
      insertSignature,
      removeSignature,
      signatures,
      attachments,
      setAttachments,
      handleFileUpload,
      removeAttachment,
      pickFiles: () => fileInputRef.current?.click(),
      pickImage: () => imageInputRef.current?.click(),
      accountEmail,
      submitRef,
      linkEditor,
      setLinkEditor,
      compact,
      readOnly,
      fontFamily,
      fontSize,
    }),
    [editor, serialize, insertSignature, removeSignature, signatures, attachments, setAttachments, handleFileUpload, removeAttachment, accountEmail, linkEditor, compact, readOnly, fontFamily, fontSize]
  );

  const toolbar = toolbarPos === "none" ? null : children || <MailToolbar />;
  const isFileDrag = (e: React.DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");

  return (
    <EditorContext.Provider value={ctx}>
      <AiAssistantProvider>
      <div
        className={cn("relative flex min-h-0 w-full flex-1 flex-col", className)}
        onDragOver={(e) => {
          if (!isFileDrag(e) || readOnly) return;
          e.preventDefault();
          if (!isDragOver) setIsDragOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDragOver(false);
        }}
        onDrop={(e) => {
          setIsDragOver(false);
          // Drops on the text are handled by the editor (images go inline).
          if (e.defaultPrevented || readOnly) return;
          const files = Array.from(e.dataTransfer.files);
          if (files.length === 0) return;
          e.preventDefault();
          void addFiles(files);
        }}
      >
        {isDragOver && (
          <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-primary bg-card/80 backdrop-blur-xs">
            <UploadCloud className="mb-2 h-10 w-10 animate-bounce text-primary" />
            <span className="text-base font-semibold tracking-tight text-foreground">Drop to attach</span>
            <span className="text-xs text-muted-foreground">Images dropped on the text go inline</span>
          </div>
        )}

        {headerElement}

        <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-xl border border-border/80 bg-card/40 shadow-xs transition-all focus-within:border-primary/50 focus-within:shadow-md">
          {toolbarPos === "top" && toolbar}

          <AiDraftBanner />

          <div
            className="min-h-0 w-full flex-1 cursor-text overflow-y-auto px-4 py-3"
            style={{ minHeight: height, maxHeight }}
            onClick={(e) => {
              if (e.target === e.currentTarget) editor?.commands.focus("end");
            }}
          >
            <EditorContent
              editor={editor}
              dir={direction}
              className="h-full text-sm text-foreground"
              style={{ fontFamily, fontSize: fontSize || undefined }}
            />
          </div>

          {editor && <MailBubbleMenus />}

          {attachments.length > 0 && (
            <AttachmentCard cancelUpload={cancelUpload} attachments={attachments} removeAttachment={removeAttachment} />
          )}

          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            multiple
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
              e.target.value = "";
              insertInlineImages(files);
            }}
          />
          <input ref={fileInputRef} type="file" className="hidden" multiple onChange={handleFileUpload} />
        </div>

        {toolbarPos === "bottom" && <div className={cn(sticky && "sticky", "bottom-0 z-10 pt-2")}>{toolbar}</div>}
      </div>
      {footerElement}
      </AiAssistantProvider>
    </EditorContext.Provider>
  );
};

/** Kept for existing imports: the composer's editor. */
export const HtmlEditor = MailEditor;

export const useHtmlEditor = (): EditorContextType => {
  const ctx = useContext(EditorContext);
  if (!ctx) throw new Error("useHtmlEditor must be used inside <MailEditor>");
  return ctx;
};

/** Same as useHtmlEditor, but null outside an editor. */
export const useOptionalHtmlEditor = (): EditorContextType | null => useContext(EditorContext);
