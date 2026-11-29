"use client";

import { ChatBot } from "@enjoys/react-chatbot-plugin";
import { Component, useMemo, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useAppSelector } from "@/store/hooks";
import { buildSupportFlow, submitFromChat } from "./support-flow";

// Help & support chat on every page: public site and signed-in app, with the plugin's own launcher (bottom right).

/** Pages where it would get in the way: calls and meetings, the admin panel (it has its own help), guest calls. */
const HIDDEN_ON = ["/guest-call", "/maintainance", "/h-panel", "/v2/meet", "/v2/workspace/calls"];

const ACTIONS = { "submit-support": submitFromChat };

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

  if (HIDDEN_ON.some((prefix) => pathname.startsWith(prefix))) return null;

  return (
    <ChatBot
      // A new sign-in starts a fresh conversation with that user's details filled in.
      key={email || "guest"}
      flow={flow}
      actionHandlers={ACTIONS}
      position="bottom-right"
      zIndex={45}
      theme={{ primaryColor: "#2563eb", mode: resolvedTheme === "dark" ? "dark" : "light" }}
      inputPlaceholder="Type a message…"
      fallbackMessage="I can help with the topics in the menu, or you can choose “Contact support” to reach our team."
      customizeChat={{
        header: { config: { title: "AirSend Support", subtitle: "We usually reply within a day", showClose: true } },
      }}
    />
  );
}
