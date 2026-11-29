"use client";

import { ChatBot, persistencePlugin } from "@enjoys/react-chatbot-plugin";
import { Component, useMemo, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useAppSelector } from "@/store/hooks";
import { buildSupportFlow, submitFromChat, supportFallback, SUPPORT_GREETING } from "./support-flow";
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

const ACTIONS = { "submit-support": submitFromChat };

/**
 * The launcher's crossfade rules. @enjoys/react-chatbot-plugin <= 1.27.4 injects its stylesheet into <head> once,
 * and Next.js can drop it there, so the chat bubble and chevron showed side by side. Rendered here until the plugin
 * renders its own styles with the widget (then this can go).
 */
const LAUNCHER_CSS = `
.cb-launcher-icon { position: absolute; display: flex; align-items: center; justify-content: center;
  transition: opacity .2s ease, transform .32s cubic-bezier(.23,1,.32,1); }
.cb-launcher-icon[data-state="hidden"] { opacity: 0; transform: rotate(-90deg) scale(.6); }
.cb-launcher-icon[data-state="shown"] { opacity: 1; transform: rotate(0deg) scale(1); }
`;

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
  const flow = useMemo(() => buildSupportFlow({ name, email }), [name, email]);
  const keywords = useMemo(() => supportKeywords(), []);
  const home = useMemo(() => supportHomeScreen(name.split(" ")[0] || undefined), [name]);
  // Chat history survives reloads, per account (a different sign-in on this browser gets its own).
  const plugins = useMemo(
    () => [persistencePlugin({ storageKey: `airsend-support:${email || "guest"}`, maxMessages: 100 })],
    [email],
  );

  if (HIDDEN_ON.some((prefix) => pathname.startsWith(prefix))) return null;

  return (
    <>
    <style data-airsend-support="" dangerouslySetInnerHTML={{ __html: LAUNCHER_CSS }} />
    <ChatBot
      // A new sign-in starts a fresh conversation with that user's details filled in.
      key={email || "guest"}
      flow={flow}
      homeScreen={home}
      navigation={supportNavigation}
      actionHandlers={ACTIONS}
      plugins={plugins}
      keywords={keywords}
      greetingResponse={SUPPORT_GREETING}
      fallbackMessage={supportFallback}
      botAvatar={botAvatar}
      markdown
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
    </>
  );
}
