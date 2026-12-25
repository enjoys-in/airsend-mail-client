import type { ChatStyle, ChatTheme } from "@enjoys/react-chatbot-plugin";

// The support chat in AirSend's colours (globals.css: zinc neutrals, 0.5rem controls), through the plugin's theme
// API. The accent stays AirSend blue, so the launcher is the same blue bubble in light and dark.

const ACCENT = "#2563eb";

/** globals.css tokens, as hex (the plugin derives contrast from real colours, not CSS variables). */
const TOKENS = {
  light: { surface: "#ffffff", ink: "#09090b", muted: "#f4f4f5", border: "#e4e4e7" },
  // The plugin paints its dark panel #14161A; the header matches it so the window reads as one surface.
  dark: { surface: "#14161a", ink: "#fafafa", muted: "#27272a", border: "#27272a" },
} as const;

export function supportTheme(dark: boolean): ChatTheme {
  const t = dark ? TOKENS.dark : TOKENS.light;
  return {
    mode: dark ? "dark" : "light",
    primaryColor: ACCENT,
    headerBg: t.surface,
    headerText: t.ink,
    bubbleBg: t.muted,
    bubbleText: t.ink,
    userBubbleBg: ACCENT,
    userBubbleText: "#ffffff",
    // The page's own font (Plus Jakarta Sans on <body>).
    fontFamily: "inherit",
    borderRadius: "16px",
    // Phones: keep a margin on every side instead of overflowing the screen.
    windowWidth: "min(400px, calc(100vw - 40px))",
    windowHeight: "min(680px, calc(100dvh - 120px))",
  };
}

export function supportStyle(dark: boolean): ChatStyle {
  const t = dark ? TOKENS.dark : TOKENS.light;
  return {
    window: { border: `1px solid ${t.border}` },
    header: { borderBottom: `1px solid ${t.border}` },
  };
}
