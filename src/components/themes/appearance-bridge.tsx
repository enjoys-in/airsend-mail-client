"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { useSettingsStore } from "@/store/settings";
import { applyThemeVars, readAppearance, resolveIsDark, themeVariables, type Appearance } from "@/lib/themes/appearance";

/** Settings shows a look before it is saved: the bridge applies it until the page sends null (reset, leave). */
const PREVIEW_EVENT = "airsend-appearance-preview";

export function previewAppearance(appearance: Appearance | null): void {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent<Appearance | null>(PREVIEW_EVENT, { detail: appearance }));
}

const systemDark = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;

/**
 * Applies the account's look (personalization.appearance) everywhere: the light/dark class through next-themes and
 * the theme's colors as CSS variables on <html>. Follows the system's light/dark (system mode) and the clock
 * (scheduled mode). An account that never chose a look keeps the device's light/dark and AirSend's classic colors.
 */
export function AppearanceBridge() {
    const loaded = useSettingsStore((s) => Boolean(s.settings));
    const stored = useSettingsStore((s) => s.settings?.personalization?.appearance);
    const { setTheme } = useTheme();
    const [preview, setPreview] = React.useState<Appearance | null>(null);
    // Bumped when the system's light/dark changes, and each minute (scheduled mode)
    const [tick, setTick] = React.useState(0);

    React.useEffect(() => {
        const onPreview = (e: Event) => setPreview((e as CustomEvent<Appearance | null>).detail ?? null);
        window.addEventListener(PREVIEW_EVENT, onPreview);
        const media = window.matchMedia?.("(prefers-color-scheme: dark)");
        const onSystem = () => setTick((t) => t + 1);
        media?.addEventListener?.("change", onSystem);
        return () => {
            window.removeEventListener(PREVIEW_EVENT, onPreview);
            media?.removeEventListener?.("change", onSystem);
        };
    }, []);

    const look = React.useMemo(() => preview ?? readAppearance(stored), [preview, stored]);

    React.useEffect(() => {
        if (look?.mode !== "scheduled") return;
        const timer = window.setInterval(() => setTick((t) => t + 1), 60_000);
        return () => window.clearInterval(timer);
    }, [look?.mode]);

    React.useEffect(() => {
        // Settings not loaded yet (or signed out): keep what the boot script painted
        if (!look && !loaded) return;
        if (!look) {
            // The account never chose a look: classic colors, the device's own light/dark
            applyThemeVars({});
            return;
        }
        const isDark = resolveIsDark(look, Boolean(systemDark()));
        setTheme(isDark ? "dark" : "light");
        applyThemeVars(themeVariables(look, isDark));
    }, [look, loaded, tick, setTheme]);

    return null;
}
