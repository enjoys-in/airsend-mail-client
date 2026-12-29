import type { CSSProperties } from "react";
import type { ChatStyle, ChatTheme } from "@enjoys/react-chatbot-plugin";

// Support chat styled to match the Upstream × Cadence landing design system
// (crisp monochrome obsidian/off-white neutrals, hairline borders, high contrast in light & dark).

const TOKENS = {
  light: {
    primary: "#0f0f10",
    primaryInk: "#fafafa",
    surface: "#ffffff",
    ink: "#0f0f10",
    muted: "#f4f1f2",
    inkMuted: "#6c6a70",
    inkFaint: "#a6a4aa",
    border: "#e6e4e7",
    hover: "rgba(15,15,16,0.06)",
    scrollbar: "rgba(15,15,16,0.18)",
    windowShadow:
      "0 2px 6px rgba(15,15,16,0.05), 0 22px 54px -18px rgba(15,15,16,0.2)",
    launcherShadow:
      "0 1px 2px rgba(15,15,16,0.08), 0 10px 24px -8px rgba(15,15,16,0.32)",
  },
  dark: {
    primary: "#f5f4f6",
    primaryInk: "#0a0a0c",
    surface: "#0d0d11",
    ink: "#f5f4f6",
    muted: "#17171f",
    inkMuted: "#a3a1ab",
    inkFaint: "#6b6975",
    border: "#262630",
    hover: "rgba(255,255,255,0.07)",
    scrollbar: "rgba(255,255,255,0.18)",
    windowShadow:
      "0 0 0 1px rgba(255,255,255,0.03) inset, 0 24px 60px -16px rgba(0,0,0,0.85)",
    launcherShadow:
      "0 0 0 1px rgba(255,255,255,0.1) inset, 0 12px 28px -10px rgba(0,0,0,0.85)",
  },
} as const;

export function supportTheme(dark: boolean): ChatTheme {
  const t = dark ? TOKENS.dark : TOKENS.light;
  return {
    mode: dark ? "dark" : "light",
    primaryColor: t.primary,
    headerBg: t.surface,
    headerText: t.ink,
    bubbleBg: t.muted,
    bubbleText: t.ink,
    userBubbleBg: t.primary,
    userBubbleText: t.primaryInk,
    // Inherits Plus Jakarta Sans from <body>.
    fontFamily: "inherit",
    borderRadius: "18px",
    // Keep a clean margin on mobile screens.
    windowWidth: "min(400px, calc(100vw - 40px))",
    windowHeight: "min(680px, calc(100dvh - 120px))",
  };
}

export function supportStyle(dark: boolean): ChatStyle {
  const t = dark ? TOKENS.dark : TOKENS.light;
  return {
    window: {
      border: `1px solid ${t.border}`,
      boxShadow: t.windowShadow,
      backgroundColor: t.surface,
    },
    header: {
      borderBottom: `1px solid ${t.border}`,
      backgroundColor: t.surface,
    },
    launcher: {
      backgroundColor: t.primary,
      color: t.primaryInk,
      border: `1px solid ${t.border}`,
      boxShadow: t.launcherShadow,
    },
    inputArea: {
      borderTop: `1px solid ${t.border}`,
      backgroundColor: t.surface,
    },
  };
}

/**
 * Overrides for the plugin's forms (3.3.0), which hard-code a translucent white card, a black description and white
 * text on the Submit button: in dark mode a grey card and a white button with white text. Theme colours instead, from
 * the variables below. Rendered by SupportChat next to the chat, so they ship with it.
 */
export const SUPPORT_FORM_CSS = `
.support-chat form {
  background: var(--cb-bg) !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
}
.support-chat form > div[style*="0.45)"] {
  color: var(--cb-ink-muted) !important;
}
.support-chat form button[type="submit"] {
  color: var(--cb-primary-ink) !important;
}
.support-chat form :is(input, textarea, select)::placeholder {
  color: var(--cb-ink-faint);
}
`;

/**
 * The chat's CSS variables, set on an element around it. The plugin (3.3.0) reads them but never sets them, so without
 * these its form fields, cards and buttons fall back to light colours (white fields on the dark window). Our own step
 * components (support-forms.tsx, support-tickets.tsx) use them too.
 */
export function supportCssVars(dark: boolean): CSSProperties {
  const t = dark ? TOKENS.dark : TOKENS.light;
  return {
    colorScheme: dark ? "dark" : "light",
    "--cb-bg": t.surface,
    "--cb-ink": t.ink,
    "--cb-ink-muted": t.inkMuted,
    "--cb-ink-faint": t.inkFaint,
    "--cb-border": t.border,
    "--cb-bubble-bg": t.muted,
    "--cb-input-bg": t.muted,
    "--cb-hover": t.hover,
    "--cb-primary": t.primary,
    "--cb-primary-ink": t.primaryInk,
    "--cb-user-bubble-text": t.primaryInk,
    "--cb-scrollbar": t.scrollbar,
    "--cb-scrollbar-hover": t.inkFaint,
  } as CSSProperties;
}
