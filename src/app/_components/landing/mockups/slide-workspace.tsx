"use client";

import { useState } from "react";
import {
  AtSign,
  Bell,
  Bold,
  ChevronDown,
  Clock,
  Code,
  FileText,
  Hash,
  Info,
  Italic,
  List,
  Megaphone,
  MoreHorizontal,
  PanelLeftClose,
  Paperclip,
  Plus,
  Search,
  Send,
  Smile,
  Star,
  Strikethrough,
  ThumbsUp,
  UserPlus,
  Users,
  Video,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SidebarFooter } from "./desktop-shell";

interface ChatMessage {
  id: string;
  author: string;
  initials: string;
  avatarBg: string;
  time: string;
  text: string;
  code?: string;
  quote?: { author: string; text: string };
  reaction?: string;
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "w1",
    author: "Maya Patel",
    initials: "MP",
    avatarBg: "bg-[#3d9c87] text-white",
    time: "10:14",
    text: "Shipped the updated CalDAV sync build — ready for team smoke testing in",
    code: "v2.12.0",
  },
  {
    id: "w2",
    author: "Daniel Kim",
    initials: "DK",
    avatarBg: "bg-[#096de3] text-white",
    time: "10:18",
    text: "Verified DKIM rotation and outbound relay metrics across staging. All green.",
    quote: {
      author: "Maya Patel",
      text: "Shipped the updated CalDAV sync build — ready for team smoke testing in v2.12.0",
    },
    reaction: "👍 3",
  },
  {
    id: "w3",
    author: "Elena Rostova",
    initials: "ER",
    avatarBg: "bg-[#983fd2] text-white",
    time: "10:25",
    text: "Starting a quick huddle in 5 minutes to review the email template previews.",
  },
];

export function SlideWorkspace() {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [draft, setDraft] = useState("");

  const handleSend = () => {
    const text = draft.trim();
    if (!text) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `local-${prev.length}`,
        author: "You",
        initials: "AF",
        avatarBg: "bg-[#096de3] text-white",
        time: "Now",
        text,
      },
    ]);
    setDraft("");
  };

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[215px_1fr]">
      {/* Workspace Sidebar (no 3rd column, exact Workspace.png layout) */}
      <aside className="hidden min-h-0 flex-col border-r border-[#e5e7eb] bg-[#f8f9fa] md:flex dark:border-[#3a3b3c] dark:bg-[#18191a]">
        <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
          {/* Team switcher */}
          <div className="mb-2.5 flex items-center justify-between gap-2 rounded-lg px-1.5 py-1 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#212832] text-[11px] font-semibold text-white">
                N
              </span>
              <div className="min-w-0">
                <div className="truncate text-[12px] font-semibold text-[#111827] dark:text-white">
                  Northstar Team
                </div>
                <div className="truncate text-[10px] text-[#6b7280] dark:text-[#8d9098]">
                  alex@flectar.com
                </div>
              </div>
            </div>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#6b7280]" />
          </div>

          <div className="mb-3 flex h-7 items-center gap-1.5 rounded-md border border-[#e5e7eb] bg-white px-2 text-[11px] text-[#6b7280] dark:border-[#3a3b3c] dark:bg-[#232425] dark:text-[#8d9098]">
            <Search className="h-3 w-3 shrink-0" />
            <span className="truncate">Search channels...</span>
          </div>

          <div className="space-y-0.5 text-[11.5px]">
            <div className="flex items-center gap-2 rounded-md px-2 py-1 text-[#374151] dark:text-[#c7c9cf]">
              <Bell className="h-3.5 w-3.5 text-rose-500" />
              <span>Activity</span>
            </div>
            <div className="flex items-center gap-2 rounded-md px-2 py-1 text-[#374151] dark:text-[#c7c9cf]">
              <Video className="h-3.5 w-3.5 text-violet-500" />
              <span>Calls and huddles</span>
            </div>
            <div className="flex items-center gap-2 rounded-md px-2 py-1 text-[#374151] dark:text-[#c7c9cf]">
              <FileText className="h-3.5 w-3.5 text-indigo-500" />
              <span>Files</span>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between px-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6b7280] dark:text-[#7c7e84]">
              <span className="flex items-center gap-1">
                <ChevronDown className="h-3 w-3" /> Channels
              </span>
              <Plus className="h-3 w-3" />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 rounded-md px-2 py-1 text-[11.5px] text-[#374151] dark:text-[#c7c9cf]">
                <Megaphone className="h-3.5 w-3.5 opacity-75" />
                <span>announcements</span>
              </div>
              <div className="flex items-center gap-2 rounded-md bg-[#e8f1fd] px-2 py-1 text-[11.5px] font-semibold text-[#096de3] dark:bg-[#283443] dark:text-white">
                <Hash className="h-3.5 w-3.5" />
                <span>general</span>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between px-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6b7280] dark:text-[#7c7e84]">
              <span className="flex items-center gap-1">
                <ChevronDown className="h-3 w-3" /> Direct messages
              </span>
              <Plus className="h-3 w-3" />
            </div>
            <div className="space-y-0.5 text-[11.5px] text-[#374151] dark:text-[#c7c9cf]">
              <div className="flex items-center gap-2 rounded-md px-2 py-1">
                <span className="relative flex h-4 w-4 items-center justify-center rounded-full bg-[#3d9c87] text-[8px] font-semibold text-white">
                  M
                  <span className="absolute -bottom-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-[#10b981]" />
                </span>
                <span className="truncate">Maya Patel</span>
              </div>
              <div className="flex items-center gap-2 rounded-md px-2 py-1">
                <span className="relative flex h-4 w-4 items-center justify-center rounded-full bg-[#096de3] text-[8px] font-semibold text-white">
                  D
                  <span className="absolute -bottom-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-[#10b981]" />
                </span>
                <span className="truncate">Daniel Kim</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom User Status Dock */}
        <div className="border-t border-[#e5e7eb] px-2.5 py-2 dark:border-[#2c2d2e]">
          <div className="flex items-center gap-2">
            <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#096de3] text-[9px] font-semibold text-white">
              AF
              <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#f8f9fa] bg-[#10b981] dark:border-[#18191a]" />
            </span>
            <div className="min-w-0 leading-tight">
              <div className="text-[11px] font-semibold text-[#111827] dark:text-white">You</div>
              <div className="text-[9.5px] text-[#6b7280] dark:text-[#8d9098]">Available</div>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between px-1 text-[#6b7280] dark:text-[#8d9098]">
            <Bell className="h-3 w-3" />
            <Smile className="h-3 w-3" />
            <span className="h-2 w-2 rounded-full bg-[#10b981]" />
            <UserPlus className="h-3 w-3" />
            <MoreHorizontal className="h-3 w-3" />
          </div>
        </div>
        <SidebarFooter />
      </aside>

      {/* Main Full-Width Chat Pane */}
      <div className="flex min-h-0 flex-1 flex-col bg-white dark:bg-[#18191a]">
        {/* Channel Header */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-[#e5e7eb] px-3.5 dark:border-[#2c2d2e]">
          <div className="flex items-center gap-2">
            <PanelLeftClose className="h-3.5 w-3.5 text-[#6b7280] dark:text-[#9ca0a8]" />
            <Hash className="h-4 w-4 text-[#6b7280] dark:text-[#9ca0a8]" />
            <span className="text-[13px] font-semibold text-[#111827] dark:text-white">
              general
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-[#6b7280] dark:text-[#9ca0a8]">
            <span className="hidden items-center gap-1 rounded-md border border-[#e5e7eb] px-1.5 py-0.5 text-[10px] font-medium sm:inline-flex dark:border-[#3a3b3c]">
              <Users className="h-3 w-3" /> 3
            </span>
            <Bell className="h-3.5 w-3.5" />
            <Video className="h-3.5 w-3.5 text-[#096de3] dark:text-[#66a2e8]" />
            <Star className="h-3.5 w-3.5" />
            <Search className="h-3.5 w-3.5" />
            <Info className="hidden h-3.5 w-3.5 sm:block" />
            <MoreHorizontal className="h-3.5 w-3.5" />
          </div>
        </div>

        {/* Message Timeline */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <div className="relative flex items-center justify-center">
            <span className="h-px w-full bg-[#e5e7eb] dark:bg-[#2c2d2e]" />
            <span className="absolute rounded-full border border-[#e5e7eb] bg-white px-2.5 py-0.5 text-[10px] font-medium text-[#6b7280] dark:border-[#3a3b3c] dark:bg-[#1f2022] dark:text-[#9ca0a8]">
              Today
            </span>
          </div>

          {messages.map((msg) => (
            <div key={msg.id} className="flex items-start gap-2.5">
              <span
                className={cn(
                  "relative mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                  msg.avatarBg
                )}
              >
                {msg.initials}
                <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-white bg-[#10b981] dark:border-[#18191a]" />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-[12px] font-semibold text-[#096de3] dark:text-[#66a2e8]">
                    {msg.author}
                  </span>
                  <span className="text-[10px] text-[#6b7280] dark:text-[#7c7e84]">
                    {msg.time}
                  </span>
                </div>

                {msg.quote && (
                  <div className="mt-1.5 rounded-lg border border-[#e5e7eb] border-l-2 border-l-[#096de3] bg-[#f8f9fa] px-2.5 py-1.5 text-[11px] dark:border-[#2c2d2e] dark:border-l-[#66a2e8] dark:bg-[#232425]">
                    <div className="font-semibold text-[#111827] dark:text-[#e9eaec]">
                      {msg.quote.author}
                    </div>
                    <div className="truncate text-[#6b7280] dark:text-[#9ca0a8]">
                      {msg.quote.text}
                    </div>
                  </div>
                )}

                <p className="mt-1 text-[12px] leading-relaxed text-[#1f2937] dark:text-[#e2e4e9]">
                  {msg.text}
                  {msg.code && (
                    <>
                      {" "}
                      <code className="rounded border border-[#e5e7eb] bg-[#f3f4f6] px-1.5 py-0.5 font-mono text-[10.5px] text-[#111827] dark:border-[#3a3b3c] dark:bg-[#232425] dark:text-[#e9eaec]">
                        {msg.code}
                      </code>
                    </>
                  )}
                </p>

                {msg.reaction && (
                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#096de3]/25 bg-[#e8f1fd] px-2 py-0.5 text-[10.5px] font-medium text-[#096de3] dark:border-[#66a2e8]/30 dark:bg-[#283443] dark:text-[#66a2e8]">
                    <ThumbsUp className="h-2.5 w-2.5" />
                    <span>3</span>
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Composer Dock */}
        <div className="shrink-0 p-3">
          <div className="rounded-xl border border-[#d1d5db] bg-[#f8f9fa] dark:border-[#3a3b3c] dark:bg-[#232425]">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Message #general"
              aria-label="Message #general preview"
              className="w-full bg-transparent px-3.5 py-2.5 text-[12px] text-[#111827] outline-none placeholder:text-[#6b7280] dark:text-white dark:placeholder:text-[#8d9098]"
            />
            <div className="flex items-center justify-between border-t border-[#e5e7eb] px-2.5 py-1.5 dark:border-[#323336]">
              <div className="flex items-center gap-2 text-[#6b7280] dark:text-[#9ca0a8]">
                <Bold className="h-3.5 w-3.5" />
                <Italic className="h-3.5 w-3.5" />
                <Strikethrough className="h-3.5 w-3.5" />
                <Code className="h-3.5 w-3.5" />
                <span className="h-3.5 w-px bg-[#d1d5db] dark:bg-[#3a3b3c]" />
                <AtSign className="h-3.5 w-3.5" />
                <Smile className="h-3.5 w-3.5" />
                <Paperclip className="h-3.5 w-3.5" />
                <List className="hidden h-3.5 w-3.5 sm:block" />
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-1 text-[10.5px] text-[#6b7280] sm:inline-flex dark:text-[#9ca0a8]">
                  Normal <ChevronDown className="h-3 w-3" />
                </span>
                <Clock className="h-3.5 w-3.5 text-[#6b7280] dark:text-[#9ca0a8]" />
                <button
                  type="button"
                  onClick={handleSend}
                  className={cn(
                    "inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium text-white transition-colors",
                    draft.trim()
                      ? "bg-[#096de3] hover:bg-[#0862cc]"
                      : "bg-[#93c5fd] dark:bg-[#154782] dark:text-white/75"
                  )}
                >
                  <Send className="h-3 w-3" />
                  <span>Send</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
