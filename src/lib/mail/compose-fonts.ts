// The composer's fonts: the default for new mail (Settings › Mail appearance), the fonts offered there and in the
// editor's toolbar, and presets matching what Gmail and Outlook send by default. The sent HTML names each font with
// fallbacks (email-serializer fontStack), so a reader without it gets a close one.

/** Used when the account has no default font saved (the same in Settings and in the composer). */
export const COMPOSE_DEFAULT_FONT = "Arial";
/** px, as stored in settings.composing.default_font_size. */
export const COMPOSE_DEFAULT_FONT_SIZE = 14;

export const COMPOSE_FONTS = [
  "Arial",
  "Calibri",
  "Helvetica",
  "Verdana",
  "Tahoma",
  "Trebuchet MS",
  "Segoe UI",
  "Roboto",
  "Inter",
  "Georgia",
  "Times New Roman",
  "Garamond",
  "Courier New",
] as const;

/** px. 13 is Gmail's "Normal"; 15 is Outlook's 11 pt (11 pt = 14.67 px). */
export const COMPOSE_FONT_SIZES = [12, 13, 14, 15, 16, 18, 20] as const;

export interface ComposeFontPreset {
  id: "gmail" | "outlook";
  label: string;
  font: string;
  size: number;
  /** How that client names it. */
  hint: string;
}

export const COMPOSE_FONT_PRESETS: readonly ComposeFontPreset[] = [
  { id: "gmail", label: "Like Gmail", font: "Arial", size: 13, hint: "Sans Serif, Normal" },
  { id: "outlook", label: "Like Outlook", font: "Calibri", size: 15, hint: "Calibri, 11 pt" },
];

/** The preset these settings match, if any. */
export const presetOf = (font: string | undefined, size: number | undefined): ComposeFontPreset | undefined =>
  COMPOSE_FONT_PRESETS.find((p) => p.font === font && p.size === size);

/** Label of a size option: px, and what Gmail or Outlook call it. */
export const fontSizeLabel = (px: number): string =>
  px === 13 ? "13 px (Gmail Normal)" : px === 15 ? "15 px (11 pt)" : `${px} px`;
