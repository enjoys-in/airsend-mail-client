/**
 * The app's look: light or dark (or as the system, or by the clock), a color theme and an accent color. Stored with
 * the account (personalization.appearance), so it follows the user to every browser and the desktop app can read
 * the same choice. Themes come from imap-web's catalog (theme-catalog.ts); "classic" is AirSend's own palette
 * (globals.css), with nothing overridden.
 *
 * No React and no DOM here (but applyThemeVars), so the rules run under the unit tests (appearance.test.ts).
 */
import {
  THEME_PRESETS,
  computeAccentTokens,
  getThemePreset,
  isValidHexColor,
  readableOn,
  presetBackgrounds,
  type ThemePreset,
} from "./theme-catalog";

export type ThemeMode = "light" | "dark" | "system" | "scheduled";
export const THEME_MODES: readonly ThemeMode[] = ["light", "dark", "system", "scheduled"];

/** AirSend's own palette (globals.css): no theme variables are set. */
export const CLASSIC_THEME = "classic";

export interface Appearance {
  mode: ThemeMode;
  /** A theme-catalog id, or "classic". */
  color_theme: string;
  /** "#rrggbb", or "" for the theme's own accent. */
  accent: string;
  /** Scheduled mode: "HH:MM" when light starts, and when dark starts. */
  schedule_light: string;
  schedule_dark: string;
  /**
   * When the look was last chosen (ms since 1970). The last change wins: the API keeps the stored look when a save
   * carries an older one (a tab or browser that still had the previous look saved something else in personalization).
   */
  updated_at?: number;
}

export const DEFAULT_APPEARANCE: Appearance = {
  mode: "dark",
  color_theme: CLASSIC_THEME,
  accent: "",
  schedule_light: "07:00",
  schedule_dark: "19:00",
};

/** The accent swatches (as imap-web's). */
export const ACCENT_SWATCHES: readonly { label: string; hex: string }[] = [
  { label: "Vivid Blue", hex: "#0969da" },
  { label: "AirSend Blue", hex: "#0078d4" },
  { label: "Apple Blue", hex: "#007aff" },
  { label: "Google Blue", hex: "#0b57d0" },
  { label: "Proton Violet", hex: "#6d4aff" },
  { label: "Royal Purple", hex: "#5c2d91" },
  { label: "Teal", hex: "#008272" },
  { label: "Crimson", hex: "#c30052" },
  { label: "Amber", hex: "#d83b01" },
  { label: "Graphite", hex: "#484644" },
];

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const readTime = (value: unknown, fallback: string) => (typeof value === "string" && TIME.test(value) ? value : fallback);
const isThemeId = (id: unknown): id is string =>
  typeof id === "string" && (id === CLASSIC_THEME || THEME_PRESETS.some((p) => p.id === id));

/**
 * The stored look (personalization.appearance), with the defaults for what is missing or unknown. null when the
 * account never chose one: the device keeps its own light/dark (the theme button's old, per-browser choice).
 */
export function readAppearance(value: unknown): Appearance | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  return {
    mode: THEME_MODES.includes(v.mode as ThemeMode) ? (v.mode as ThemeMode) : DEFAULT_APPEARANCE.mode,
    color_theme: isThemeId(v.color_theme) ? v.color_theme : CLASSIC_THEME,
    accent: typeof v.accent === "string" && isValidHexColor(v.accent) ? v.accent.trim().toLowerCase() : "",
    schedule_light: readTime(v.schedule_light, DEFAULT_APPEARANCE.schedule_light),
    schedule_dark: readTime(v.schedule_dark, DEFAULT_APPEARANCE.schedule_dark),
    ...(typeof v.updated_at === "number" && v.updated_at > 0 ? { updated_at: v.updated_at } : {}),
  };
}

/** The same look (what is chosen, not when). */
export function sameLook(a: Appearance | null | undefined, b: Appearance | null | undefined): boolean {
  if (!a || !b) return a === b;
  return a.mode === b.mode && a.color_theme === b.color_theme && a.accent === b.accent
    && a.schedule_light === b.schedule_light && a.schedule_dark === b.schedule_dark;
}

/** A look just chosen: stamped now, so it wins over any older one saved later (see updated_at). */
export function chosenNow(look: Appearance): Appearance {
  return { ...look, updated_at: Date.now() };
}

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Whether the app shows dark: by the mode, the system's choice (system) and the clock (scheduled). */
export function resolveIsDark(appearance: Appearance, systemDark: boolean, now: Date = new Date()): boolean {
  switch (appearance.mode) {
    case "dark":
      return true;
    case "light":
      return false;
    case "system":
      return systemDark;
    default: {
      const current = now.getHours() * 60 + now.getMinutes();
      const light = minutes(appearance.schedule_light);
      const dark = minutes(appearance.schedule_dark);
      if (light === dark) return systemDark;
      // Light from 07:00 to 19:00, or across midnight when light starts later than dark
      return light < dark ? current < light || current >= dark : current >= dark && current < light;
    }
  }
}

/** The theme shown: the chosen one, or its light/dark counterpart when the mode shows the other. null for classic. */
export function effectivePreset(colorTheme: string, isDark: boolean): ThemePreset | null {
  if (colorTheme === CLASSIC_THEME || !isThemeId(colorTheme)) return null;
  const chosen = getThemePreset(colorTheme);
  return chosen.isDark === isDark ? chosen : getThemePreset(chosen.counterpartId);
}

/** "#rrggbb" as the "H S% L%" triplet the CSS variables hold (globals.css: hsl(var(--background))). */
export function hexToHslTriplet(hex: string): string {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  const round = (x: number) => Math.round(x * 10) / 10;
  return `${round(h)} ${round(s * 100)}% ${round(l * 100)}%`;
}

/** Every variable a theme can set: removed again for classic. */
export const THEME_VARIABLES = [
  "--background", "--foreground", "--card", "--card-foreground", "--popover", "--popover-foreground",
  "--primary", "--primary-foreground", "--secondary", "--secondary-foreground", "--muted", "--muted-foreground",
  "--accent", "--accent-foreground", "--border", "--input", "--ring",
  "--sidebar-background", "--sidebar-foreground", "--sidebar-primary", "--sidebar-primary-foreground",
  "--sidebar-accent", "--sidebar-accent-foreground", "--sidebar-border", "--sidebar-ring",
] as const;

/**
 * The CSS variables for a look, as globals.css names them. Classic without an accent sets none; classic with one
 * sets only the accent's (primary buttons, focus rings, the sidebar's selection).
 */
export function themeVariables(appearance: Appearance, isDark: boolean): Record<string, string> {
  const preset = effectivePreset(appearance.color_theme, isDark);
  const accentHex = appearance.accent || preset?.accentDefault || "";
  const vars: Record<string, string> = {};
  if (preset) {
    const hsl = hexToHslTriplet;
    Object.assign(vars, {
      "--background": hsl(preset.bgBase),
      "--foreground": hsl(preset.textPrimary),
      "--card": hsl(preset.bgSurface),
      "--card-foreground": hsl(preset.textPrimary),
      "--popover": hsl(preset.bgElevated),
      "--popover-foreground": hsl(preset.textPrimary),
      "--secondary": hsl(preset.bgElevated),
      "--secondary-foreground": hsl(preset.textPrimary),
      "--muted": hsl(preset.bgElevated),
      "--muted-foreground": hsl(preset.textMuted),
      "--accent": hsl(preset.bgHover),
      "--accent-foreground": hsl(preset.textPrimary),
      "--border": hsl(preset.border),
      "--input": hsl(preset.borderStrong),
      "--sidebar-background": hsl(preset.bgSurface),
      "--sidebar-foreground": hsl(preset.textSecondary),
      "--sidebar-accent": hsl(preset.bgHover),
      "--sidebar-accent-foreground": hsl(preset.textPrimary),
      "--sidebar-border": hsl(preset.border),
    });
  }
  if (accentHex) {
    const tokens = computeAccentTokens(accentHex, isDark);
    // On a theme the accent must read as text on its backgrounds too (links, the selected folder)
    const shown = preset ? readableOn(tokens.hex, presetBackgrounds(preset), 3, isDark) : tokens.hex;
    const onAccent = hexToHslTriplet(tokens.contrast);
    Object.assign(vars, {
      "--primary": hexToHslTriplet(shown),
      "--primary-foreground": onAccent,
      "--ring": hexToHslTriplet(shown),
      "--sidebar-primary": hexToHslTriplet(shown),
      "--sidebar-primary-foreground": onAccent,
      "--sidebar-ring": hexToHslTriplet(shown),
    });
  }
  return vars;
}

/** localStorage: the variables last applied, set again before the page paints (see THEME_BOOT_SCRIPT). */
export const THEME_VARS_KEY = "airsend_theme_vars";

/** Sets the variables on <html> (removing the others) and keeps them for the next page load. */
export function applyThemeVars(vars: Record<string, string>): void {
  if (typeof document === "undefined") return;
  const style = document.documentElement.style;
  for (const name of THEME_VARIABLES) {
    if (name in vars) style.setProperty(name, vars[name]);
    else style.removeProperty(name);
  }
  try {
    localStorage.setItem(THEME_VARS_KEY, JSON.stringify(vars));
  } catch {
    /* private mode: the next load paints classic first */
  }
}

/**
 * Inline <head> script: the last theme's variables before the first paint, so a themed app doesn't flash classic.
 * (next-themes sets the light/dark class the same way.)
 */
export const THEME_BOOT_SCRIPT = `try{var v=JSON.parse(localStorage.getItem(${JSON.stringify(THEME_VARS_KEY)})||"{}");var s=document.documentElement.style;for(var k in v){if(/^--[a-z-]+$/.test(k)&&typeof v[k]==="string")s.setProperty(k,v[k])}}catch(e){}`;
