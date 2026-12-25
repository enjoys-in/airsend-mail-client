"use client";

import { ChatBot, persistencePlugin, type MarkdownOptions } from "@enjoys/react-chatbot-plugin";
import { Component, useMemo, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useAppSelector } from "@/store/hooks";
import type { SupportUser } from "./support-context";
import { buildSupportFlow, supportFallback, SUPPORT_GREETING } from "./support-flow";
import { supportActions, supportComponents } from "./support-forms";
import { supportKeywords } from "./support-knowledge";
import {
  BOT_NAME,
  botAvatar,
  supportHomeScreen,
  supportLauncherNotification,
  supportNavigation,
} from "./support-shell";

// Help & support chat on every page: public site and signed-in app, laid out like the plugin's demo: launcher bottom
// right with a popup, a Home screen, and a Home / Messages / News tab bar (support-shell.tsx).

/** Pages where it would get in the way: calls and meetings, the admin panel (it has its own help), guest calls. */
const HIDDEN_ON = ["/guest-call", "/maintainance", "/h-panel", "/v2/meet", "/v2/workspace/calls"];

/** Since 3.2 the chat's Markdown keeps only https links clickable. Every answer links to this site, so allow just
 *  this host, and plain http only when the site itself is served over http (a local dev server). */
const MARKDOWN: MarkdownOptions =
  typeof window === "undefined"
    ? {}
    : { allowedDomains: [window.location.hostname], allowHttp: window.location.protocol === "http:" };

/** A failing help widget must never take the page down: it just disappears (and logs). */
class SupportChatBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("Support chat failed:", error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function SupportChat() {
  return (
    <SupportChatBoundary>
      <SupportChatWidget />
    </SupportChatBoundary>
  );
}

function SupportChatWidget() {
  const pathname = usePathname() ?? "";
  const { resolvedTheme } = useTheme();
  const name = useAppSelector((s) => s.accounts?.currAccount?.name) ?? "";
  const email = useAppSelector((s) => s.accounts?.currAccount?.email) ?? "";
  const org = useAppSelector((s) => s.accounts?.currAccount?.tenant_name) ?? "";
  const user = useMemo<SupportUser>(() => ({ name, email, org }), [name, email, org]);
  const flow = useMemo(() => buildSupportFlow(user), [user]);
  // Forms send through these; the bug report's review step and the DNS records are step components.
  const actions = useMemo(() => supportActions(user), [user]);
  const components = useMemo(() => supportComponents(user), [user]);
  const keywords = useMemo(() => supportKeywords(), []);
  const home = useMemo(() => supportHomeScreen(name.split(" ")[0] || undefined), [name]);
  // Chat history survives reloads, per account (a different sign-in on this browser gets its own).
  const plugins = useMemo(
    () => [persistencePlugin({ storageKey: `airsend-support:${email || "guest"}`, maxMessages: 100 })],
    [email],
  );

  if (HIDDEN_ON.some((prefix) => pathname.startsWith(prefix))) return null;

  return (
    <ChatBot
      // A new sign-in starts a fresh conversation with that user's details filled in.
      key={email || "guest"}
      flow={flow}
      homeScreen={home}
      navigation={supportNavigation}
      actionHandlers={actions}
      components={components}
      plugins={plugins}
      keywords={keywords}
      greetingResponse={SUPPORT_GREETING}
      fallbackMessage={supportFallback}
      botAvatar={botAvatar}
      markdown={MARKDOWN}
      typingDelay={400}
      enableEmoji
      position="bottom-right"
      zIndex={45}
      theme={{ primaryColor: "#2563eb", mode: resolvedTheme === "dark" ? "dark" : "light" }}
      inputPlaceholder="Type a message…"
      customizeChat={{
        header: {
          config: { title: BOT_NAME, subtitle: "We usually reply within a day", showClose: true, showMinimize: true, showRestart: true },
        },
        branding: {
          config: {
            poweredBy: "Enjoys ChatBot",
            poweredByUrl: "https://github.com/enjoys-in/react-chatbot-plugin",
            showBranding: true,
          },
        },
        launcherNotification: { config: supportLauncherNotification },
      }}
    />
  );
}
