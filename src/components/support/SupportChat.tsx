"use client";

import { ChatBot, type ConversationsConfig, type MarkdownOptions } from "@enjoys/react-chatbot-plugin";
import { Component, useEffect, useMemo, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { SUPPORT_CHAT_STORAGE_PREFIX } from "@/db/wipe-pending";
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
import { supportStyle, supportTheme } from "./support-theme";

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

/** Where an account's support conversations are kept. "Sign out and clear data on this device" deletes every key
 *  with this prefix (db/wipe-pending.ts). Only the chat's own messages: never tokens. */
export const supportConversationsKey = (email: string) =>
  `${SUPPORT_CHAT_STORAGE_PREFIX}conversations:${email || "guest"}`;

/** Before 3.x the history was a single thread kept by persistencePlugin under this key; conversations replace it. */
const legacyHistoryKey = (email: string) => `${SUPPORT_CHAT_STORAGE_PREFIX}${email || "guest"}`;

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
  const dark = resolvedTheme === "dark";
  const theme = useMemo(() => supportTheme(dark), [dark]);
  const style = useMemo(() => supportStyle(dark), [dark]);
  // Past conversations, listed on the Messages tab and kept per account (a different sign-in gets its own list).
  const conversations = useMemo<ConversationsConfig>(
    () => ({
      persist: supportConversationsKey(email),
      allowDelete: true,
      title: "Messages",
      newLabel: "New conversation",
      emptyText: "No conversations yet. Start one, or pick a topic on Home.",
    }),
    [email],
  );
  useEffect(() => {
    try {
      localStorage.removeItem(legacyHistoryKey(email));
    } catch {
      // storage unavailable
    }
  }, [email]);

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
      conversations={conversations}
      keywords={keywords}
      greetingResponse={SUPPORT_GREETING}
      fallbackMessage={supportFallback}
      botAvatar={botAvatar}
      markdown={MARKDOWN}
      typingDelay={400}
      enableEmoji
      position="bottom-right"
      zIndex={45}
      theme={theme}
      style={style}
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
