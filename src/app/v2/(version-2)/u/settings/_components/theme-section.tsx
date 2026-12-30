"use client";

import React from "react";
import { Check, Clock, Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { ACCENT_SWATCHES, CLASSIC_THEME, type Appearance, type ThemeMode } from "@/lib/themes/appearance";
import { THEME_PRESETS, isValidHexColor, type ThemeCategory, type ThemePreset } from "@/lib/themes/theme-catalog";

const MODES: { value: ThemeMode; label: string; description: string; icon: React.ElementType }[] = [
    { value: "light", label: "Light", description: "Always light", icon: Sun },
    { value: "dark", label: "Dark", description: "Always dark", icon: Moon },
    { value: "system", label: "Match system", description: "As your device", icon: Monitor },
    { value: "scheduled", label: "Scheduled", description: "By the time of day", icon: Clock },
];

const CATEGORIES: { value: ThemeCategory; label: string }[] = [
    { value: "standard", label: "Standard & comfort" },
    { value: "brand", label: "Brand palettes" },
    { value: "editor", label: "Editor classics" },
];

/** A theme's card: its background, surface, text and accent as a small mock. */
function ThemeSwatch({ preset, selected, onSelect }: { preset: ThemePreset; selected: boolean; onSelect: () => void }) {
    return (
        <button
            type="button"
            onClick={onSelect}
            aria-pressed={selected}
            title={preset.description}
            className={cn(
                "group flex flex-col gap-1.5 rounded-lg border p-1.5 text-left transition-colors",
                selected ? "border-primary ring-2 ring-primary/40" : "border-border hover:border-foreground/30",
            )}
        >
            <div className="relative h-12 w-full overflow-hidden rounded-md" style={{ background: preset.bgBase }}>
                <div className="absolute inset-y-0 left-0 w-1/4" style={{ background: preset.bgSurface }} />
                <div className="absolute left-[32%] right-2 top-2 h-1.5 rounded" style={{ background: preset.textPrimary, opacity: 0.85 }} />
                <div className="absolute left-[32%] right-6 top-5 h-1.5 rounded" style={{ background: preset.textMuted, opacity: 0.7 }} />
                <div className="absolute bottom-2 left-[32%] h-2.5 w-8 rounded-full" style={{ background: preset.accentDefault }} />
                {selected && (
                    <span className="absolute right-1 top-1 rounded-full bg-primary p-0.5 text-primary-foreground">
                        <Check className="size-3" />
                    </span>
                )}
            </div>
            <span className="truncate px-0.5 text-[11.5px] font-medium">{preset.label}</span>
        </button>
    );
}

/**
 * Settings, Appearance, Theme: light/dark/system/scheduled, the color theme and the accent. Shown at once (the page
 * previews it) and saved with the page's Save bar.
 */
export function ThemeSection({ value, onChange }: { value: Appearance; onChange: (next: Appearance) => void }) {
    const set = (patch: Partial<Appearance>) => onChange({ ...value, ...patch });
    // The hex field's text while typing; follows the accent when it changes elsewhere (a swatch, a reset)
    const [customAccent, setCustomAccent] = React.useState(value.accent);
    const [shownAccent, setShownAccent] = React.useState(value.accent);
    if (shownAccent !== value.accent) {
        setShownAccent(value.accent);
        setCustomAccent(value.accent);
    }
    const isSwatch = ACCENT_SWATCHES.some((s) => s.hex === value.accent);

    return (
        <div className="space-y-6">
            {/* Mode */}
            <div className="space-y-2">
                <div className="text-sm font-medium">Mode</div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {MODES.map(({ value: mode, label, description, icon: Icon }) => (
                        <button
                            key={mode}
                            type="button"
                            onClick={() => set({ mode })}
                            aria-pressed={value.mode === mode}
                            className={cn(
                                "flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors",
                                value.mode === mode ? "border-primary bg-primary/5 ring-1 ring-primary/40" : "border-border hover:border-foreground/30",
                            )}
                        >
                            <Icon className="size-4 shrink-0 text-muted-foreground" />
                            <span className="min-w-0">
                                <span className="block text-sm font-medium">{label}</span>
                                <span className="block truncate text-[11px] text-muted-foreground">{description}</span>
                            </span>
                        </button>
                    ))}
                </div>
                {value.mode === "scheduled" && (
                    <div className="flex flex-wrap items-center gap-4 pt-1 text-sm">
                        <label className="flex items-center gap-2">
                            <Sun className="size-4 text-muted-foreground" /> Light from
                            <input
                                type="time"
                                value={value.schedule_light}
                                onChange={(e) => e.target.value && set({ schedule_light: e.target.value })}
                                className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                            />
                        </label>
                        <label className="flex items-center gap-2">
                            <Moon className="size-4 text-muted-foreground" /> Dark from
                            <input
                                type="time"
                                value={value.schedule_dark}
                                onChange={(e) => e.target.value && set({ schedule_dark: e.target.value })}
                                className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                            />
                        </label>
                    </div>
                )}
            </div>

            {/* Color theme */}
            <div className="space-y-3">
                <div>
                    <div className="text-sm font-medium">Color theme</div>
                    <p className="text-xs text-muted-foreground">
                        Each theme has a light and a dark side: the mode above picks which one shows.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => set({ color_theme: CLASSIC_THEME })}
                    aria-pressed={value.color_theme === CLASSIC_THEME}
                    className={cn(
                        "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
                        value.color_theme === CLASSIC_THEME ? "border-primary ring-2 ring-primary/40" : "border-border hover:border-foreground/30",
                    )}
                >
                    {value.color_theme === CLASSIC_THEME && <Check className="size-4 text-primary" />}
                    AirSend Classic <span className="text-xs text-muted-foreground">(the default look)</span>
                </button>
                {CATEGORIES.map((category) => (
                    <div key={category.value} className="space-y-1.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{category.label}</div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                            {THEME_PRESETS.filter((p) => p.category === category.value).map((preset) => (
                                <ThemeSwatch
                                    key={preset.id}
                                    preset={preset}
                                    selected={value.color_theme === preset.id}
                                    onSelect={() => set({ color_theme: preset.id })}
                                />
                            ))}
                        </div>
                    </div>
                ))}
            </div>

            {/* Accent */}
            <div className="space-y-2">
                <div>
                    <div className="text-sm font-medium">Accent color</div>
                    <p className="text-xs text-muted-foreground">Buttons, selection and focus rings.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => set({ accent: "" })}
                        aria-pressed={value.accent === ""}
                        className={cn(
                            "h-8 rounded-full border px-3 text-xs transition-colors",
                            value.accent === "" ? "border-primary ring-2 ring-primary/40" : "border-border hover:border-foreground/30",
                        )}
                    >
                        Theme default
                    </button>
                    {ACCENT_SWATCHES.map((swatch) => (
                        <button
                            key={swatch.hex}
                            type="button"
                            title={swatch.label}
                            aria-label={swatch.label}
                            aria-pressed={value.accent === swatch.hex}
                            onClick={() => set({ accent: swatch.hex })}
                            className={cn(
                                "flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition",
                                value.accent === swatch.hex ? "ring-2 ring-foreground" : "hover:scale-110",
                            )}
                            style={{ background: swatch.hex }}
                        >
                            {value.accent === swatch.hex && <Check className="size-4 text-white" />}
                        </button>
                    ))}
                    <label
                        className={cn(
                            "flex h-8 items-center gap-1.5 rounded-full border px-2 text-xs",
                            value.accent && !isSwatch ? "border-primary ring-2 ring-primary/40" : "border-border",
                        )}
                    >
                        <input
                            type="color"
                            aria-label="Custom accent color"
                            value={isValidHexColor(customAccent) ? customAccent : "#0969da"}
                            onChange={(e) => set({ accent: e.target.value.toLowerCase() })}
                            className="size-5 cursor-pointer rounded-full border-0 bg-transparent p-0"
                        />
                        <input
                            type="text"
                            aria-label="Custom accent hex"
                            placeholder="#0969da"
                            value={customAccent}
                            maxLength={7}
                            onChange={(e) => {
                                setCustomAccent(e.target.value);
                                if (isValidHexColor(e.target.value)) set({ accent: e.target.value.trim().toLowerCase() });
                            }}
                            className="w-[4.5rem] bg-transparent font-mono outline-none"
                        />
                    </label>
                </div>
            </div>
        </div>
    );
}
