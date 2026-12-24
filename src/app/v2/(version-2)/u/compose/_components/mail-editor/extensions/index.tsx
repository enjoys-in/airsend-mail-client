"use client";

import React from "react";
import { Extension, type AnyExtension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TextStyleKit } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Mention from "@tiptap/extension-mention";
import Emoji, { gitHubEmojis, type EmojiItem } from "@tiptap/extension-emoji";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import { createLowlight, common } from "lowlight";
import { MailRawBlock } from "./raw-block";
import { AiDraftMark } from "./ai-draft-mark";
import { MailImage } from "./mail-image";
import { SlashCommand, type SlashItem } from "./slash-command";
import { suggestionRenderer } from "./suggestion-popup";
import { avatarColor } from "../../RecipientChips";
import { cn } from "@/lib/utils";

export interface MentionContact {
  /** Address; stored as the mention's id. */
  id: string;
  /** Display name, or the address. */
  label: string;
}

export interface MailExtensionOptions {
  placeholder: string;
  /** Contacts matching what follows "@". */
  searchContacts: (query: string) => Promise<MentionContact[]>;
  /** Called when a contact is mentioned (the composer adds them to Cc). */
  onMention?: (contact: MentionContact) => void;
  slashItems: () => SlashItem[];
  /** Ctrl/Cmd+Enter. */
  onSubmit?: () => void;
  /** Ctrl/Cmd+K. */
  onLinkShortcut?: () => void;
}

const lowlight = createLowlight(common);

/** Emoji list without the GitHub-only custom images (they would not reach recipients). */
export const MAIL_EMOJIS: EmojiItem[] = gitHubEmojis.filter((e) => !!e.emoji);
const EMOJI_BY_NAME = new Map(MAIL_EMOJIS.map((e) => [e.name, e.emoji as string]));
export const resolveEmoji = (name: string) => EMOJI_BY_NAME.get(name);

function searchEmojis(query: string): EmojiItem[] {
  const q = query.toLowerCase();
  if (!q) return MAIL_EMOJIS.slice(0, 8);
  const starts: EmojiItem[] = [];
  const contains: EmojiItem[] = [];
  for (const e of MAIL_EMOJIS) {
    if (e.shortcodes.some((s) => s.startsWith(q))) starts.push(e);
    else if (e.shortcodes.some((s) => s.includes(q)) || e.tags.some((t) => t.startsWith(q))) contains.push(e);
    if (starts.length >= 10) break;
  }
  return [...starts, ...contains].slice(0, 10);
}

const MailKeymap = Extension.create<{ onSubmit?: () => void; onLinkShortcut?: () => void }>({
  name: "mailKeymap",
  addOptions() {
    return { onSubmit: undefined, onLinkShortcut: undefined };
  },
  addKeyboardShortcuts() {
    return {
      "Mod-Enter": () => {
        this.options.onSubmit?.();
        return !!this.options.onSubmit;
      },
      "Mod-k": () => {
        this.options.onLinkShortcut?.();
        return !!this.options.onLinkShortcut;
      },
    };
  },
});

export function createMailExtensions(opts: MailExtensionOptions): AnyExtension[] {
  return [
    StarterKit.configure({
      codeBlock: false,
      heading: { levels: [1, 2, 3] },
      link: {
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        defaultProtocol: "https",
        protocols: ["mailto", "tel"],
        HTMLAttributes: { target: "_blank", rel: "noopener noreferrer" },
      },
      dropcursor: { color: "hsl(var(--primary))", width: 2 },
    }),
    TextStyleKit.configure({ lineHeight: false }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Highlight.configure({ multicolor: true }),
    Subscript,
    Superscript,
    TaskList,
    TaskItem.configure({ nested: true }),
    Table.configure({ resizable: true, cellMinWidth: 60 }),
    TableRow,
    TableHeader,
    TableCell,
    CodeBlockLowlight.configure({ lowlight, defaultLanguage: null }),
    MailImage,
    MailRawBlock,
    AiDraftMark,
    Markdown,
    Placeholder.configure({ placeholder: opts.placeholder, includeChildren: false }),
    CharacterCount,
    Emoji.configure({
      emojis: MAIL_EMOJIS,
      enableEmoticons: true,
      suggestion: {
        items: ({ query }: { query: string }) => searchEmojis(query),
        render: suggestionRenderer<EmojiItem>({
          title: "Emoji",
          itemKey: (e) => e.name,
          renderItem: (e) => (
            <>
              <span className="w-5 text-center text-base leading-none">{e.emoji}</span>
              <span className="truncate">:{e.shortcodes[0]}:</span>
            </>
          ),
        }),
      },
    }),
    Mention.configure({
      HTMLAttributes: { class: "mail-mention" },
      renderText: ({ node }) => `@${node.attrs.label ?? node.attrs.id}`,
      suggestion: {
        char: "@",
        items: async ({ query }: { query: string }) => {
          try {
            return await opts.searchContacts(query);
          } catch {
            return [];
          }
        },
        command: ({ editor, range, props }) => {
          const contact = props as unknown as MentionContact;
          const nodeAfter = editor.view.state.selection.$to.nodeAfter;
          if (nodeAfter?.text?.startsWith(" ")) range.to += 1;
          editor
            .chain()
            .focus()
            .insertContentAt(range, [
              { type: "mention", attrs: { id: contact.id, label: contact.label } },
              { type: "text", text: " " },
            ])
            .run();
          opts.onMention?.(contact);
        },
        render: suggestionRenderer<MentionContact>({
          title: "Mention (adds to Cc)",
          empty: "No matching contacts",
          itemKey: (c) => c.id,
          renderItem: (c) => (
            <>
              <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white", avatarColor(c.id))}>
                {(c.label || c.id).charAt(0).toUpperCase()}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{c.label}</span>
                {c.label !== c.id && <span className="truncate text-[11px] text-muted-foreground">{c.id}</span>}
              </span>
            </>
          ),
        }) as any,
      },
    }),
    SlashCommand.configure({ items: opts.slashItems }),
    MailKeymap.configure({ onSubmit: opts.onSubmit, onLinkShortcut: opts.onLinkShortcut }),
  ];
}
