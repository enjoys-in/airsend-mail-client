"use client";

import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ReactRenderer } from "@tiptap/react";
import type { SuggestionKeyDownProps, SuggestionOptions, SuggestionProps } from "@tiptap/suggestion";
import { cn } from "@/lib/utils";

export interface SuggestionListHandle {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

export interface SuggestionListProps<T> {
  items: T[];
  command: (item: T) => void;
  /** One row; `active` is the keyboard-highlighted row. */
  renderItem: (item: T, active: boolean) => React.ReactNode;
  itemKey: (item: T) => string;
  empty?: string;
  title?: string;
}

function SuggestionListInner<T>(
  { items, command, renderItem, itemKey, empty, title }: SuggestionListProps<T>,
  ref: React.ForwardedRef<SuggestionListHandle>
) {
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => setIndex(0), [items]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (!items.length) return false;
      if (event.key === "ArrowDown") {
        setIndex((i) => (i + 1) % items.length);
        return true;
      }
      if (event.key === "ArrowUp") {
        setIndex((i) => (i - 1 + items.length) % items.length);
        return true;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        const item = items[index];
        if (item) command(item);
        return true;
      }
      return false;
    },
  }));

  return (
    <div
      ref={listRef}
      role="listbox"
      className="max-h-72 w-64 overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg animate-in fade-in zoom-in-95"
    >
      {title && <div className="px-2 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</div>}
      {items.length === 0 ? (
        <div className="px-2 py-2 text-xs text-muted-foreground">{empty ?? "No results"}</div>
      ) : (
        items.map((item, i) => (
          <button
            key={itemKey(item)}
            type="button"
            role="option"
            aria-selected={i === index}
            data-index={i}
            onMouseEnter={() => setIndex(i)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => command(item)}
            className={cn(
              "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors",
              i === index ? "bg-accent text-accent-foreground" : "hover:bg-accent/60"
            )}
          >
            {renderItem(item, i === index)}
          </button>
        ))
      )}
    </div>
  );
}

export const SuggestionList = forwardRef(SuggestionListInner) as <T>(
  props: SuggestionListProps<T> & { ref?: React.Ref<SuggestionListHandle> }
) => React.ReactElement;

type ListConfig<T> = Omit<SuggestionListProps<T>, "items" | "command">;

/** `render` for a TipTap suggestion: a keyboard-driven list placed under the caret. */
export function suggestionRenderer<T>(config: ListConfig<T>): NonNullable<SuggestionOptions<T>["render"]> {
  return () => {
    let renderer: ReactRenderer<SuggestionListHandle, any> | null = null;
    let host: HTMLDivElement | null = null;

    const place = (props: SuggestionProps<T>) => {
      const rect = props.clientRect?.();
      if (!host || !rect) return;
      const height = host.offsetHeight || 200;
      const below = rect.bottom + 6;
      const top = below + height > window.innerHeight - 8 ? Math.max(8, rect.top - height - 6) : below;
      const left = Math.min(rect.left, window.innerWidth - (host.offsetWidth || 256) - 8);
      host.style.top = `${top}px`;
      host.style.left = `${Math.max(8, left)}px`;
    };

    const listProps = (props: SuggestionProps<T>) => ({ ...config, items: props.items, command: (item: T) => props.command(item) });

    return {
      onStart: (props) => {
        renderer = new ReactRenderer(SuggestionList as any, { props: listProps(props), editor: props.editor });
        host = document.createElement("div");
        host.style.position = "fixed";
        host.style.zIndex = "80";
        host.appendChild(renderer.element);
        document.body.appendChild(host);
        place(props);
        requestAnimationFrame(() => place(props));
      },
      onUpdate: (props) => {
        renderer?.updateProps(listProps(props));
        place(props);
      },
      onKeyDown: (props) => {
        if (props.event.key === "Escape") {
          host?.remove();
          host = null;
          return true;
        }
        return renderer?.ref?.onKeyDown(props) ?? false;
      },
      onExit: () => {
        host?.remove();
        host = null;
        renderer?.destroy();
        renderer = null;
      },
    };
  };
}
