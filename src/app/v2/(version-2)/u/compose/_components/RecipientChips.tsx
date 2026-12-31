import React, { useEffect, useRef, useState } from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { X, AlertCircle, History } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { hasRecipientSeparator, splitTyped } from "./recipient-split";

export type Chip = {
  id: string;
  email: string;
  isValid: boolean;
};

export type RecipientType = "to" | "cc" | "bcc" | string;

export interface RecipientChipsProps {
  label: string; // "To", "Cc", "Bcc", etc.
  chips: Chip[];
  inputValue: string;
  setInputValue: (val: string) => void;
  removeChip: (id: string, type: any) => void;
  handleKeyDown: (
    e: React.KeyboardEvent<HTMLInputElement>,
    type: any
  ) => void;
  handleBlur: (value: string, type: any) => void;
  type: RecipientType;
  /** DOM id for the text input */
  inputId?: string;
  placeholder?: string;
  /** Extra controls rendered on the right of the row (e.g. Cc / Bcc toggles) */
  trailing?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  /** Previously used contacts offered under the input (already filtered by the caller). */
  suggestions?: RecipientSuggestion[];
  /** Called with the "Name <email>" / bare address of the picked suggestion. */
  onSelectSuggestion?: (recipient: string, type: any) => void;
  /** The ✕ of a suggestion (or Shift+Delete on it): takes that address out of the suggestions. */
  onRemoveSuggestion?: (email: string) => void;
}

export type RecipientSuggestion = {
  email: string;
  name?: string;
  /** Value added as a chip, e.g. `Jane <jane@x.com>`. */
  value: string;
};

/** Parse "Name <email>" format — returns { name, address } or just { address } for plain emails */
export function parseEmailChip(raw: string): {
  name: string | null;
  address: string;
} {
  const match = raw.match(/^(.+?)\s*<([^\s@]+@[^\s@]+\.[^\s@]+)>$/);
  if (match) {
    return { name: match[1].trim(), address: match[2] };
  }
  return { name: null, address: raw };
}

export const getChipDisplay = (raw: string) => parseEmailChip(raw).name || raw;

export const getChipInitial = (raw: string) => {
  const { name, address } = parseEmailChip(raw);
  return (name || address || "?").charAt(0).toUpperCase();
};

/** Stable avatar colour per address so the same person always looks the same */
const AVATAR_COLORS = [
  "bg-violet-500",
  "bg-sky-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-fuchsia-500",
  "bg-teal-500",
  "bg-indigo-500",
];

export const avatarColor = (raw: string) => {
  const key = parseEmailChip(raw).address;
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

export default function RecipientChips({
  label,
  chips,
  inputValue,
  setInputValue,
  removeChip,
  handleKeyDown,
  handleBlur,
  type,
  inputId,
  placeholder,
  trailing,
  className,
  disabled = false,
  suggestions = [],
  onSelectSuggestion,
  onRemoveSuggestion,
}: RecipientChipsProps) {
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const fieldId = inputId ?? `${type}-recipients-input`;
  const [active, setActive] = useState(0);
  // With an empty field the recent list is only a hint: Enter/Tab must not pick from it
  // until the user has moved into it with the arrow keys.
  const [navigated, setNavigated] = useState(false);
  const listable = focused && !disabled && suggestions.length > 0;
  // The list opens once something is typed, or with the arrow keys on an empty field. Opening it on focus put it
  // over the Cc / Bcc rows below: a click meant for Bcc landed on a contact and added it to To instead.
  const open = listable && (inputValue.trim() !== "" || navigated);

  // A new list (typing narrows it) starts from the top again.
  useEffect(() => {
    setActive(0);
    setNavigated(false);
  }, [suggestions]);

  const pick = (s: RecipientSuggestion) => onSelectSuggestion?.(s.value, type);

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (listable && !open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      setActive(0);
      return setNavigated(true);
    }
    if (open) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setNavigated(true);
        return setActive((i) => (i + 1) % suggestions.length);
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setNavigated(true);
        return setActive((i) => (i - 1 + suggestions.length) % suggestions.length);
      }
      // Space and comma keep adding exactly what was typed.
      const wantsPick = inputValue.trim() !== "" || navigated;
      if ((e.key === "Enter" || e.key === "Tab") && wantsPick && suggestions[active]) {
        e.preventDefault();
        return pick(suggestions[active]);
      }
      if (e.key === "Delete" && e.shiftKey && navigated && onRemoveSuggestion && suggestions[active]) {
        e.preventDefault();
        return onRemoveSuggestion(suggestions[active].email);
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setNavigated(false);
        return setFocused(false);
      }
    }
    handleKeyDown(e, type);
  };

  return (
    <div
      className={cn(
        "group flex items-start gap-3 px-3.5 py-1.5 border-b border-border/50 transition-colors duration-150 focus-within:bg-muted/20",
        className
      )}
    >
      {/* Label */}
      <label
        htmlFor={fieldId}
        className="w-12 shrink-0 pt-1 text-xs font-medium text-muted-foreground/80 select-none tracking-tight"
      >
        {label}
      </label>

      {/* Chips container & input */}
      <PopoverPrimitive.Root open={open}>
      <PopoverPrimitive.Anchor asChild>
      <div
        className="flex flex-1 min-w-0 flex-wrap items-center gap-1.5 min-h-[30px] cursor-text"
        // A press on the free space of the row (beside or under the chips) types into the field.
        onMouseDown={(e) => {
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          inputRef.current?.focus();
        }}
      >
        {chips.map((chip) => {
          const { name, address } = parseEmailChip(chip.email);
          return (
            <Popover key={chip.id}>
              <PopoverTrigger asChild>
                <div
                  role="button"
                  tabIndex={0}
                  className={cn(
                    "inline-flex h-[26px] max-w-[260px] items-center gap-1.5 rounded-full border pl-1 pr-1.5 text-xs font-medium cursor-pointer transition-all duration-150 select-none shadow-xs",
                    chip.isValid
                      ? "bg-muted/60 dark:bg-muted/30 border-border/70 text-foreground hover:bg-muted hover:border-border"
                      : "bg-destructive/10 border-destructive/30 text-destructive hover:bg-destructive/15"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full text-[10px] font-semibold leading-none text-white",
                      chip.isValid ? avatarColor(chip.email) : "bg-destructive"
                    )}
                  >
                    {chip.isValid ? (
                      getChipInitial(chip.email)
                    ) : (
                      <AlertCircle className="h-3 w-3" />
                    )}
                  </span>
                  <span className="truncate max-w-[180px] text-xs">
                    {getChipDisplay(chip.email)}
                  </span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeChip(chip.id, type);
                    }}
                    className="shrink-0 rounded-full p-0.5 text-muted-foreground/70 hover:text-foreground hover:bg-foreground/10 transition-colors"
                    aria-label={`Remove ${chip.email}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </PopoverTrigger>
              <PopoverContent className="w-68 p-3 shadow-lg rounded-xl border-border/80" side="bottom" align="start">
                <div className="flex flex-col items-center gap-2 text-center">
                  <Avatar className="h-12 w-12 ring-2 ring-border/50">
                    <AvatarFallback
                      className={cn(
                        "text-lg font-semibold text-white",
                        chip.isValid ? avatarColor(chip.email) : "bg-destructive"
                      )}
                    >
                      {getChipInitial(chip.email)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 w-full">
                    {name && (
                      <p className="text-sm font-semibold truncate text-foreground">
                        {name}
                      </p>
                    )}
                    <p className="break-all text-xs text-muted-foreground mt-0.5">
                      {address}
                    </p>
                    {!chip.isValid && (
                      <p className="mt-1.5 text-xs text-destructive font-medium flex items-center justify-center gap-1">
                        <AlertCircle className="h-3 w-3 shrink-0" />
                        This email address appears invalid
                      </p>
                    )}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          );
        })}

        {/* Text input */}
        <input
          // text, not email: an email input trims spaces and drops line breaks from its value as it is typed or
          // pasted, so "a@x.com b@y.com" or a trailing space never reached the splitting below.
          type="text"
          inputMode="email"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          ref={inputRef}
          id={fieldId}
          disabled={disabled}
          value={inputValue}
          onChange={(e) => {
            const { finished, rest } = splitTyped(e.target.value);
            if (!finished.trim()) return setInputValue(e.target.value);
            handleBlur(finished, type);
            setInputValue(rest.trimStart());
          }}
          // A pasted list becomes one chip per address (the composer splits it, recipient-split). Read from the
          // clipboard: a one-line input drops line breaks, which would glue a one-per-line list together.
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text");
            if (!hasRecipientSeparator(pasted)) return;
            e.preventDefault();
            const el = e.currentTarget;
            const start = el.selectionStart ?? inputValue.length;
            const end = el.selectionEnd ?? inputValue.length;
            handleBlur(`${inputValue.slice(0, start)} ${pasted} ${inputValue.slice(end)}`, type);
          }}
          autoComplete="off"
          onFocus={() => setFocused(true)}
          onKeyDown={onInputKeyDown}
          onBlur={(e) => {
            setFocused(false);
            setNavigated(false);
            handleBlur(e.target.value, type);
          }}
          placeholder={
            chips.length === 0
              ? placeholder ?? `Add ${label.toLowerCase()} recipients`
              : ""
          }
          className="h-[26px] flex-1 min-w-[140px] bg-transparent text-xs sm:text-sm text-foreground placeholder:text-muted-foreground/60 outline-none disabled:cursor-not-allowed"
        />
      </div>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          // Focus stays in the input; the list is only a helper.
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          // Pressing anywhere in the list, its scrollbar included, must not take focus from the input: the blur
          // would close the list mid-scroll.
          onMouseDown={(e) => e.preventDefault()}
          className="z-50 w-80 max-w-[90vw] rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none"
        >
          <div className="flex items-center gap-1.5 px-2 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground/80">
            <History className="h-3 w-3" />
            {inputValue.trim() ? "Matching contacts" : "Recent contacts"}
          </div>
          <div role="listbox" className="max-h-60 overflow-y-auto">
            {suggestions.map((s, i) => (
              <div
                key={s.email}
                role="option"
                aria-selected={i === active}
                // mousedown, not click: keeps focus in the input so blur does not chip the typed text first
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(s);
                }}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  "group/suggestion flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5",
                  i === active && "bg-muted"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white",
                    avatarColor(s.email)
                  )}
                >
                  {(s.name || s.email).charAt(0).toUpperCase()}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-xs font-medium text-foreground">
                    {s.name || s.email}
                  </span>
                  {s.name && (
                    <span className="truncate text-[11px] text-muted-foreground">{s.email}</span>
                  )}
                </span>
                {onRemoveSuggestion && (
                  <button
                    type="button"
                    tabIndex={-1}
                    title="Remove from suggestions"
                    aria-label={`Remove ${s.email} from suggestions`}
                    // Its own mousedown: the row's would add the contact.
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveSuggestion(s.email);
                    }}
                    className={cn(
                      "shrink-0 rounded-full p-1 text-muted-foreground/70 transition-opacity hover:bg-foreground/10 hover:text-foreground",
                      "opacity-0 focus-visible:opacity-100 group-hover/suggestion:opacity-100 [@media(hover:none)]:opacity-100",
                      i === active && "opacity-100"
                    )}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>

      {trailing && <div className="shrink-0 pt-0.5">{trailing}</div>}
    </div>
  );
}
