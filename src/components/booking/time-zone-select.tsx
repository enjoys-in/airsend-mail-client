"use client";

import { memo, useMemo, useState } from "react";
import { Check, ChevronsUpDown, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { timeZones, tzCity, tzOffsetLabel } from "@/lib/booking-time";

interface TimeZoneSelectProps {
  value: string;
  onChange: (tz: string) => void;
  className?: string;
  /** "ghost" for the guest page's sidebar, "outline" for forms */
  variant?: "ghost" | "outline";
  disabled?: boolean;
  id?: string;
}

/** A searchable IANA time zone picker that shows each zone's current UTC offset. */
function TimeZoneSelect({ value, onChange, className, variant = "outline", disabled, id }: TimeZoneSelectProps) {
  const [open, setOpen] = useState(false);
  const zones = useMemo(() => {
    if (!open) return [];
    const now = new Date();
    const list = timeZones();
    const all = list.includes(value) ? list : [value, ...list];
    return all.map((tz) => ({ tz, offset: tzOffsetLabel(tz, now), label: tz.replace(/_/g, " ") }));
  }, [open, value]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant={variant}
          role="combobox"
          aria-expanded={open}
          aria-label="Time zone"
          disabled={disabled}
          className={cn("h-9 min-w-0 justify-between gap-2 font-normal", variant === "ghost" && "-ml-2 px-2", className)}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Globe className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{tzCity(value)}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{tzOffsetLabel(value)}</span>
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <Command>
          <CommandInput placeholder="Search time zone…" />
          <CommandList className="max-h-72">
            <CommandEmpty>No time zone found.</CommandEmpty>
            {zones.map(({ tz, offset, label }) => (
              <CommandItem
                key={tz}
                value={`${label} ${offset}`}
                onSelect={() => {
                  onChange(tz);
                  setOpen(false);
                }}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Check className={cn("h-3.5 w-3.5 shrink-0", tz === value ? "opacity-100" : "opacity-0")} />
                  <span className="truncate">{label}</span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{offset}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export default memo(TimeZoneSelect);
