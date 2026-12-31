"use client";

import React, { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Mail clients' defaults: the page's styles (the editor's tables, the theme's colors, pre-wrap text)
 * do not reach into the shadow root, and `all: initial` stops the inherited ones at its edge.
 */
const SHADOW_CSS = `
:host { all: initial; display: block; }
.mail { font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: normal; color: #1f2328; overflow-x: auto; overflow-wrap: break-word; }
img { max-width: 100%; }
a { color: #0969da; }
p { margin: 0; }
`;

/**
 * HTML of a mail part (a signature, a quoted original) shown as a mail client shows it, on paper white:
 * what the recipient gets, whatever the app's theme. `html` must already be sanitized.
 */
export function RawMailHtml({ html, className }: { html: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const host = ref.current;
    if (!host) return;
    const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${SHADOW_CSS}</style><div class="mail">${html}</div>`;
  }, [html]);

  // The paper: white in both themes (mail HTML is written for white), framed only where the page is dark
  return <div ref={ref} className={cn("rounded-md bg-white dark:px-3 dark:py-2", className)} />;
}
