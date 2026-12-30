"use client";

import { ChatBot, ratingPlugin, type ChatPlugin, type ConversationsConfig, type MarkdownOptions } from "@enjoys/react-chatbot-plugin";
import { Component, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useAppSelector } from "@/store/hooks";
import type { SupportUser } from "./support-context";
import { buildSupportFlow, supportFallback, SUPPORT_GREETING } from "./support-flow";
import { supportActions, supportComponents } from "./support-forms";
import { supportKeywords } from "./support-knowledge";
import { aiShouldAnswer, supportAiAvailable, supportAiPlugin } from "./support-ai";
import { chatRatingRef, rateSupport } from "@/lib/support";
import {
  BOT_NAME,
  botAvatar,
  REPLY_TIME,
  supportHomeScreen,
  supportLauncherNotification,
  supportNavigation,
  supportSlashCommands,
} from "./support-shell";
import { legacyHistoryKey, supportConversationsKey } from "./support-storage";
import { SUPPORT_FORM_CSS, supportCssVars, supportStyle, supportTheme } from "./support-theme";
import { AirsendMark } from "@/components/shared/airsend-logo";

// Help & support chat on every page: public site and signed-in app. The launcher sits bottom right with a popup; the
// window has a Home screen, the conversation list (Messages) and News (support-shell.tsx), topic answers
// (support-knowledge.ts) and forms (support-forms.tsx), themed with AirSend's tokens (support-theme.ts). Signed in, with
// the server's AI on, typed questions that no topic or form picks up are answered by the support assistant
// (support-ai.ts), grounded in the same knowledge.

const AI_LOOKING = "✨ Let me look that up…";

/** The rating card at the end of a conversation; each ended conversation is rated on its own (a new chat-… ref). */
function conversationRating(): ChatPlugin {
  return ratingPlugin({
    triggers: ["flowEnd"],
    prompt: "Glad I could help! How did we do?",
    allowComment: true,
    thankYouMessage: (rating) => (rating >= 4 ? "Thanks! 💙" : "Thanks for telling us. We'll do better."),
    onRate: (rating, comment) => {
      rateSupport(chatRatingRef(), rating, comment).catch((e) => console.warn("Support rating not saved:", e));
    },
  });
}

/** Pages where it would get in the way: calls and meetings, the admin panel (it has its own help), guest calls. */
// Also off on workspace chats (channels, DMs): the launcher sat on the message box's Send button
const HIDDEN_ON = ["/guest-call", "/maintainance", "/h-panel", "/v2/meet", "/v2/workspace/calls", "/v2/workspace/c/", "/v2/workspace/dm/"];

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
      {/* Hidden while a message is being written (globals.css): the launcher covered the Send button */}
      <div className="support-chat">
        <SupportChatWidget />
      </div>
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
  const allKeywords = useMemo(() => supportKeywords(), []);
  // The support assistant: only when the server says it is on for this account (hidden when AI is off)
  const [aiOn, setAiOn] = useState(false);
  useEffect(() => {
    let live = true;
    if (email) supportAiAvailable().then((on) => live && setAiOn(on));
    return () => {
      live = false;
      setAiOn(false);
    };
  }, [email]);
  // With the assistant, the catch-all routes ("help", "how to", "docs", "email address") give way to it
  const keywords = useMemo(() => (aiOn ? allKeywords.filter((r) => (r.priority ?? 0) >= 0) : allKeywords), [aiOn, allKeywords]);
  const plugins = useMemo(() => {
    const list: ChatPlugin[] = [];
    if (aiOn) list.push(supportAiPlugin(keywords));
    // Signed in: when a conversation ends ("That's all, thanks"), a 1-5 rating with an optional comment
    if (email) list.push(conversationRating());
    return list;
  }, [aiOn, keywords, email]);
  // With the assistant on, what it answers gets a short "looking it up" instead of "I'm not sure" (a reply is needed:
  // without one, a step waiting for a button would answer "I didn't quite get that")
  const fallback = useMemo(
    () => (aiOn ? (text: string) => (aiShouldAnswer({ sender: "user", text }, keywords) ? AI_LOOKING : supportFallback()) : supportFallback),
    [aiOn, keywords],
  );
  const dark = resolvedTheme === "dark";
  const home = useMemo(
    () => supportHomeScreen({ firstName: name.split(" ")[0] || undefined, email, dark }),
    [name, email, dark],
  );
  const navigation = useMemo(() => supportNavigation(Boolean(email)), [email]);
  const theme = useMemo(() => supportTheme(dark), [dark]);
  const style = useMemo(() => supportStyle(dark), [dark]);
  const cssVars = useMemo(() => supportCssVars(dark), [dark]);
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
    // The chat's colours for its forms and step components (it reads these variables but doesn't set them)
    <div style={cssVars} data-theme={dark ? "dark" : "light"}>
      <style>{SUPPORT_FORM_CSS}</style>
      <ChatBot
        // A new sign-in starts a fresh conversation with that user's details filled in.
        key={`${email || "guest"}:${aiOn ? "ai" : "flow"}`}
        flow={flow}
        homeScreen={home}
        navigation={navigation}
        actionHandlers={actions}
        components={components}
        conversations={conversations}
        keywords={keywords}
        greetingResponse={SUPPORT_GREETING}
        fallbackMessage={fallback}
        plugins={plugins}
        botAvatar={botAvatar}
        launcherIcon={<AirsendMark className="size-6" />}
        markdown={MARKDOWN}
        slashCommands={supportSlashCommands}
        enableSearch
        typingDelay={400}
        enableEmoji
        position="bottom-right"
        zIndex={45}
        theme={theme}
        style={style}
        inputPlaceholder="Type a message…"
        customizeChat={{
          header: {
            config: {
              title: BOT_NAME,
              subtitle: REPLY_TIME,
              avatar: dark ? "/airsend-mark-badge-dark.svg" : "/airsend-mark-badge.svg",
              showClose: true,
              showMinimize: true,
              showRestart: true,
            },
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
    </div>
  );
}
