import type {
  HomeScreenConfig,
  HomeScreenContext,
  LauncherNotificationConfig,
  NavigationConfig,
} from "@enjoys/react-chatbot-plugin";
import { Bot, CreditCard, Mail, MessageCircle, Newspaper, House, Rocket } from "lucide-react";
import type { ReactNode } from "react";

// The messenger shell around the support chat (as in the plugin's "All plugins" demo): a Home screen with actions,
// a bottom tab bar (Home / Messages / News) and a popup above the launcher.

export const BOT_NAME = "AirSend Support";

export const botAvatar = <Bot className="size-4 text-white" aria-hidden />;

const icon = (node: ReactNode) => <span className="flex items-center [&_svg]:size-5">{node}</span>;

export function supportHomeScreen(firstName?: string): HomeScreenConfig {
  return {
    greeting: firstName ? `Hi ${firstName} 👋` : "Hi there 👋",
    tagline: "How can we help?",
    actions: [
      {
        id: "contact",
        label: "Send us a message",
        description: "We reply by email, usually within a day",
        icon: icon(<MessageCircle />),
        stepId: "contact",
      },
      { id: "start", label: "Getting started", icon: icon(<Rocket />), stepId: "start" },
      { id: "mail", label: "Mail apps & DNS", icon: icon(<Mail />), stepId: "mail-apps" },
      { id: "plans", label: "Plans & billing", icon: icon(<CreditCard />), stepId: "billing" },
    ],
    cta: { label: "Ask a question" },
  };
}

/** News tab: the closing notice first, then what changed recently. Its button asks about it in the chat. */
function NewsPanel({ sendMessage }: HomeScreenContext) {
  const items: [string, string][] = [
    ["📦 Airsend Mail is closing soon", "Development is complete and the project will be archived. You can keep using it until it closes."],
    ["🔗 Share files", "Public links with an expiry, or share with people in your organization."],
    ["↩️ Undo deleted messages", "Your own messages can be restored for 10 minutes."],
    ["💬 Help in the app", "This chat: quick answers, and a form that reaches our team."],
  ];
  return (
    <div className="grid gap-2.5 overflow-y-auto p-4">
      <h3 className="m-0 text-[15px] font-semibold">News</h3>
      {items.map(([title, desc]) => (
        <div key={title} className="rounded-xl border border-black/10 p-3 dark:border-white/10">
          <strong className="text-sm">{title}</strong>
          <p className="mt-1 text-[13px] opacity-75">{desc}</p>
        </div>
      ))}
      <button
        type="button"
        onClick={() => sendMessage("What does closing mean for my account?")}
        className="rounded-[10px] border border-black/15 px-3 py-2 text-sm hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5"
      >
        Ask about this
      </button>
    </div>
  );
}

export const supportNavigation: NavigationConfig = {
  defaultTab: "home",
  tabs: [
    { id: "home", label: "Home", icon: icon(<House />) },
    { id: "messages", label: "Messages", icon: icon(<MessageCircle />) },
    { id: "news", label: "News", icon: icon(<Newspaper />), badge: true, component: NewsPanel },
  ],
};

export const supportLauncherNotification: LauncherNotificationConfig = {
  enabled: true,
  delay: 3000,
  heading: "Hi there 👋",
  message: "Questions about AirSend? Open me for quick answers, or send us a message.",
  sender: BOT_NAME,
  timestamp: "Just now",
  showClose: true,
  openOnClick: true,
};
