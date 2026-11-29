"use client";

import { ChatBot, useChatContext } from "@enjoys/react-chatbot-plugin";
import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { LifeBuoy } from "lucide-react";
import { useAppSelector } from "@/store/hooks";
import { buildSupportFlow, submitFromChat } from "./support-flow";

// Help & support chat on every page: public site and signed-in app. It opens from a tab on the right edge (where the
// old "Report" tab was) instead of a corner button, so it never covers a composer's Send button.

/** Pages where it would get in the way: calls and meetings, the admin panel (it has its own help), guest calls. */
const HIDDEN_ON = ["/guest-call", "/maintainance", "/h-panel", "/v2/meet", "/v2/workspace/calls"];

const ACTIONS = { "submit-support": submitFromChat };

function SupportTab() {
  const { state, dispatch } = useChatContext();
  if (state.isOpen) return null; // the chat window has its own close button
  return (
    <button
      type="button"
      onClick={() => dispatch({ type: "TOGGLE_OPEN" })}
      aria-label="Help & support"
      title="Help & support"
      className="fixed right-0 top-1/2 z-40 -translate-y-1/2 rounded-l-lg bg-blue-600 p-3 text-white shadow-lg transition-transform hover:scale-105 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-400"
    >
      <LifeBuoy className="size-6" aria-hidden />
    </button>
  );
}

export default function SupportChat() {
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
        launcher: { component: <SupportTab /> },
      }}
    />
  );
}
