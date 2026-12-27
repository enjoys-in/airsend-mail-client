"use client";

import {
  formatConversationDate,
  HomeStatusLevel,
  type HomeScreenAction,
  type HomeScreenConfig,
  type HomeScreenContext,
  type LauncherNotificationConfig,
  type NavigationConfig,
  type SlashCommand,
} from "@enjoys/react-chatbot-plugin";
import {
  Bug,
  CalendarDays,
  CreditCard,
  Filter,
  FolderOpen,
  Globe,
  Headset,
  House,
  Megaphone,
  MessageCircle,
  Monitor,
  Newspaper,
  Server,
  ShieldCheck,
  Ticket,
  Users,
  Video,
} from "lucide-react";
import { useState, type ComponentType, type ReactNode } from "react";
import { ANNOUNCEMENT, NewsPage, NewsTab } from "./support-news";
import { recentConversations } from "./support-storage";
import { ticketsTab } from "./support-tickets";
import { AirsendLogo, AirsendMark } from "@/components/shared/airsend-logo";

// The messenger shell around the support chat: a Home screen (greeting, announcement, recent conversations and a
// card per AirSend area), a bottom tab bar (Home / Messages / My tickets / News), slash commands and a popup above the
// launcher.

export const BOT_NAME = "AirSend Support";
export const REPLY_TIME = "We usually reply within a day";

export const botAvatar = (
  <AirsendMark className="size-4 text-white dark:text-[#0a0a0c]" />
);

const icon = (node: ReactNode) => (
  <span className="flex items-center [&_svg]:size-5" aria-hidden>
    {node}
  </span>
);

const ACTIONS: HomeScreenAction[] = [
  { id: "mail-setup", label: "Mail setup", description: "IMAP/SMTP, DNS, DKIM, SPF & DMARC", icon: icon(<Server />), stepId: "mail-apps" },
  { id: "domains", label: "Domains & custom domain", description: "Check your domain's DNS step by step", icon: icon(<Globe />), stepId: "dns" },
  { id: "billing", label: "Billing & plan", icon: icon(<CreditCard />), stepId: "billing" },
  { id: "shared", label: "Shared mailboxes & aliases", description: "Send As, delegation, catch-all", icon: icon(<Users />), stepId: "shared" },
  { id: "rules", label: "Rules, Sieve & vacation", icon: icon(<Filter />), stepId: "rules" },
  { id: "storage", label: "Files & storage", description: "S3, Telegram, Google Drive", icon: icon(<FolderOpen />), stepId: "storage" },
  { id: "workspace", label: "Workspace & Meet", icon: icon(<Video />), stepId: "workspace" },
  { id: "calendar", label: "Calendar", description: "CalDAV and calendar apps", icon: icon(<CalendarDays />), stepId: "calendar" },
  { id: "desktop", label: "Desktop app", icon: icon(<Monitor />), stepId: "desktop" },
  { id: "security", label: "Security & 2FA", description: "Authenticator app, passkeys", icon: icon(<ShieldCheck />), stepId: "security" },
  { id: "bug", label: "Report a bug", description: "Four short steps", icon: icon(<Bug />), stepId: "bug" },
  { id: "human", label: "Talk to a human", description: REPLY_TIME, icon: icon(<Headset />), stepId: "human" },
];

const RECENT = 3;

/** The newest conversations, above the actions. Hidden until there is one. */
function makeRecentConversations(email: string): ComponentType<HomeScreenContext> {
  return function RecentConversations({ openConversations }: HomeScreenContext) {
    // Read once when Home shows; the plugin writes the list as conversations change.
    const [items] = useState(() => recentConversations(email, RECENT));
    if (!items.length || !openConversations) return null;
    return (
      <section
        aria-labelledby="support-recent"
        className="overflow-hidden rounded-[14px] border border-[var(--cb-border)] bg-[var(--cb-bg)] text-[var(--cb-ink)]"
      >
        <div className="flex items-center justify-between px-3.5 pt-3">
          <h3 id="support-recent" className="m-0 text-[13px] font-semibold">
            Recent conversations
          </h3>
          <button
            type="button"
            onClick={openConversations}
            className="rounded-md px-1.5 py-0.5 text-xs text-[var(--cb-primary)] hover:bg-[var(--cb-hover)] focus-visible:outline-2 focus-visible:outline-[var(--cb-primary)]"
          >
            See all
          </button>
        </div>
        <ul className="m-0 list-none p-1.5">
          {items.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={openConversations}
                className="flex w-full items-center gap-2 rounded-[10px] px-2 py-2 text-left hover:bg-[var(--cb-hover)] focus-visible:outline-2 focus-visible:outline-[var(--cb-primary)]"
              >
                <MessageCircle className="size-4 shrink-0 text-[var(--cb-ink-muted)]" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[13px] ${c.unreadCount ? "font-semibold" : ""}`}>
                    {c.title || "New conversation"}
                  </span>
                  {c.preview && <span className="block truncate text-xs text-[var(--cb-ink-muted)]">{c.preview}</span>}
                </span>
                <span className="shrink-0 text-[11px] text-[var(--cb-ink-muted)]">{formatConversationDate(c.updatedAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  };
}

export interface SupportHomeOptions {
  firstName?: string;
  email: string;
  dark: boolean;
}

export function supportHomeScreen({ firstName, email, dark }: SupportHomeOptions): HomeScreenConfig {
  return {
    // Reusable vector AirSend pinwheel mark + wordmark above the greeting.
    logo: <AirsendLogo size="sm" />,
    background: dark
      ? "linear-gradient(155deg, #1b1520 0%, #13131b 38%, #0d0d11 72%)"
      : "linear-gradient(155deg, #fef5ec 0%, #f7f3fc 38%, #fafafa 72%)",
    greeting: firstName ? `Hi ${firstName} 👋` : "Hi there 👋",
    tagline: "How can we help?",
    status: {
      title: ANNOUNCEMENT.title,
      description: ANNOUNCEMENT.description,
      level: HomeStatusLevel.Maintenance,
      icon: <Megaphone className="size-5" aria-hidden />,
      page: { title: "News", component: NewsPage },
    },
    sections: [{ id: "recent", component: makeRecentConversations(email), shell: false, placement: "above" }],
    actions: ACTIONS,
    cta: { label: "Ask a question" },
  };
}

/** The tab bar; My tickets lists the tickets of the signed-in account (support-tickets.tsx). */
export function supportNavigation(signedIn: boolean): NavigationConfig {
  return {
    defaultTab: "home",
    tabs: [
      { id: "home", label: "Home", icon: icon(<House />) },
      { id: "messages", label: "Messages", icon: icon(<MessageCircle />) },
      { id: "tickets", label: "My tickets", icon: icon(<Ticket />), component: ticketsTab(signedIn) },
      { id: "news", label: "News", icon: icon(<Newspaper />), badge: true, component: NewsTab },
    ],
  };
}

/** Shortcuts on top of the built-in /help, /back, /cancel and /restart. */
export const supportSlashCommands: SlashCommand[] = [
  { name: "bug", description: "Report a bug", aliases: ["report", "issue"], handler: (ctx) => ctx.goToStep("bug") },
  { name: "human", description: "Talk to a human", aliases: ["contact", "agent"], handler: (ctx) => ctx.goToStep("human") },
  { name: "dns", description: "Check my domain's DNS", aliases: ["domain"], handler: (ctx) => ctx.goToStep("dns") },
  { name: "storage", description: "Storage setup helper", aliases: ["files", "s3", "telegram"], handler: (ctx) => ctx.goToStep("storage") },
  { name: "feature", description: "Suggest a feature", aliases: ["idea"], handler: (ctx) => ctx.goToStep("feature") },
  { name: "topics", description: "Show every topic", aliases: ["menu"], handler: (ctx) => ctx.goToStep("more") },
];

/** The popup above the launcher: a few messages in turn (3.2), then it hides itself. */
export const supportLauncherNotification: LauncherNotificationConfig = {
  enabled: true,
  delay: 3000,
  sender: BOT_NAME,
  messages: [
    { heading: "Hi there 👋", message: "Questions about AirSend? Open me for quick answers, or talk to our team." },
    { heading: "🐞 Found a bug?", message: "Report it in four short steps, with the details we need attached." },
    { heading: "🌐 Setting up a domain?", message: "I can check which DNS records it needs." },
  ],
  interval: 6000,
  loop: false,
  duration: 30000,
  showClose: true,
  openOnClick: true,
};
