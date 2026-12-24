"use client";

import React from "react";
import { Extension, type Editor, type Range } from "@tiptap/core";
import Suggestion from "@tiptap/suggestion";
import { PluginKey } from "@tiptap/pm/state";
import type { LucideIcon } from "lucide-react";
import { suggestionRenderer } from "./suggestion-popup";

export interface SlashItem {
  id: string;
  title: string;
  description?: string;
  icon: LucideIcon;
  keywords?: string[];
  run: (editor: Editor, range: Range) => void;
}

export interface SlashCommandOptions {
  /** Current menu entries (they depend on the composer: signatures, templates, uploads). */
  items: () => SlashItem[];
}

const matches = (item: SlashItem, query: string) => {
  const q = query.toLowerCase().trim();
  if (!q) return true;
  return [item.title, ...(item.keywords ?? [])].some((w) => w.toLowerCase().includes(q));
};

const SlashKey = new PluginKey("mailSlashCommand");

/** "/" at the start of a word opens a menu of blocks to insert. */
export const SlashCommand = Extension.create<SlashCommandOptions>({
  name: "mailSlashCommand",

  addOptions() {
    return { items: () => [] };
  },

  addProseMirrorPlugins() {
    return [
      Suggestion<SlashItem, SlashItem>({
        editor: this.editor,
        pluginKey: SlashKey,
        char: "/",
        allowSpaces: false,
        startOfLine: false,
        allow: ({ state, range }) => {
          // Not inside code, and only after whitespace or at the start of a block.
          const $from = state.doc.resolve(range.from);
          if ($from.parent.type.spec.code) return false;
          const before = state.doc.textBetween(Math.max($from.start(), range.from - 1), range.from, "\n", "\n");
          return before === "" || /\s/.test(before);
        },
        items: ({ query }) => this.options.items().filter((item) => matches(item, query)).slice(0, 12),
        command: ({ editor, range, props }) => props.run(editor, range),
        render: suggestionRenderer<SlashItem>({
          title: "Insert",
          empty: "No matching block",
          itemKey: (item) => item.id,
          renderItem: (item) => {
            const Icon = item.icon;
            return (
              <>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border/70 bg-background">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{item.title}</span>
                  {item.description && <span className="truncate text-[11px] text-muted-foreground">{item.description}</span>}
                </span>
              </>
            );
          },
        }),
      }),
    ];
  },
});
