"use client";

import React, { useEffect, useState } from "react";
import { Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** "Mod-Shift-x" → "Ctrl+Shift+X" / "⌘⇧X". */
export function formatShortcut(keys: string): string {
  const mac = isMac();
  return keys
    .split("-")
    .map((k) => {
      if (k === "Mod") return mac ? "⌘" : "Ctrl";
      if (k === "Shift") return mac ? "⇧" : "Shift";
      if (k === "Alt") return mac ? "⌥" : "Alt";
      return k.length === 1 ? k.toUpperCase() : k;
    })
    .join(mac ? "" : "+");
}

export function Tip({ label, shortcut, children, side = "top" }: { label: string; shortcut?: string; children: React.ReactElement; side?: "top" | "bottom" }) {
  return (
    <Tooltip delayDuration={350}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} className="flex items-center gap-2 px-2 py-1 text-xs">
        <span>{label}</span>
        {shortcut && <kbd className="rounded border border-border/70 bg-muted px-1 font-mono text-[10px] text-muted-foreground">{formatShortcut(shortcut)}</kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

export interface ToolButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  shortcut?: string;
  active?: boolean;
  tipSide?: "top" | "bottom";
}

export const ToolButton = React.forwardRef<HTMLButtonElement, ToolButtonProps>(function ToolButton(
  { label, shortcut, active, tipSide, className, children, ...rest },
  ref
) {
  return (
    <Tip label={label} shortcut={shortcut} side={tipSide}>
      <Button
        ref={ref}
        type="button"
        variant="ghost"
        size="sm"
        aria-label={label}
        aria-pressed={active}
        // Keep the text selection: clicking a button must not blur the editor first.
        onMouseDown={(e) => e.preventDefault()}
        className={cn(
          "h-[30px] min-w-[30px] shrink-0 rounded-md px-1.5 transition-colors duration-150",
          active ? "bg-primary/15 text-primary hover:bg-primary/20" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
          className
        )}
        {...rest}
      >
        {children}
      </Button>
    </Tip>
  );
});

export const ToolSeparator = () => <span aria-hidden className="mx-0.5 h-4 w-px shrink-0 bg-border/70" />;

export const TEXT_COLORS = [
  "#000000", "#434343", "#666666", "#999999", "#b7b7b7", "#ffffff",
  "#dc2626", "#ea580c", "#d97706", "#16a34a", "#0891b2", "#2563eb",
  "#4f46e5", "#7c3aed", "#db2777", "#64748b", "#991b1b", "#1e3a8a",
];
export const HIGHLIGHT_COLORS = [
  "#fef08a", "#fde68a", "#fed7aa", "#fecaca", "#fbcfe8", "#e9d5ff",
  "#c7d2fe", "#bfdbfe", "#a5f3fc", "#bbf7d0", "#d9f99d", "#e5e7eb",
];

/** Swatch grid with a custom colour and "none". */
export function ColorGrid({
  colors,
  value,
  onPick,
  onClear,
  clearLabel,
}: {
  colors: string[];
  value?: string | null;
  onPick: (color: string) => void;
  onClear: () => void;
  clearLabel: string;
}) {
  const [custom, setCustom] = useState(value || "#000000");
  useEffect(() => {
    if (value) setCustom(value);
  }, [value]);
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-6 gap-1.5">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            title={c}
            aria-label={c}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(c)}
            className={cn(
              "h-6 w-6 rounded-md border border-border/70 shadow-xs transition-transform hover:scale-110",
              value?.toLowerCase() === c && "ring-2 ring-primary ring-offset-1 ring-offset-background"
            )}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Input
          type="color"
          value={custom}
          aria-label="Custom colour"
          onChange={(e) => setCustom(e.target.value)}
          onBlur={() => onPick(custom)}
          className="h-7 w-10 cursor-pointer p-0.5"
        />
        <Button type="button" variant="outline" size="sm" className="h-7 flex-1 text-xs" onClick={() => onPick(custom)}>
          Use {custom}
        </Button>
      </div>
      <Button type="button" variant="ghost" size="sm" className="h-7 w-full justify-start gap-2 text-xs" onClick={onClear}>
        <Ban className="h-3.5 w-3.5" /> {clearLabel}
      </Button>
    </div>
  );
}
