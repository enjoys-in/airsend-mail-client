"use client";

import {
  Calendar,
  ChevronDown,
  FileText,
  Mail,
  MessageSquare,
  Minus,
  Plus,
  Settings,
  Square,
  Users,
  Video,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type MockupSlideId =
  | "mail"
  | "calendar"
  | "meet"
  | "call"
  | "workspace"
  | "contacts";

export const MOCKUP_TABS: Array<{
  id: MockupSlideId;
  title: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "mail", title: "Launch plan for the spring ...", label: "Mail", icon: Mail },
  { id: "calendar", title: "Calendar", label: "Calendar", icon: Calendar },
  { id: "meet", title: "Meet", label: "Meet", icon: Video },
  { id: "call", title: "Launch review (Live)", label: "Live Call", icon: Video },
  { id: "workspace", title: "Workspace", label: "Workspace", icon: MessageSquare },
  { id: "contacts", title: "Contacts", label: "Contacts", icon: Users },
];

interface DesktopShellProps {
  activeId: MockupSlideId;
  onSelect: (id: MockupSlideId) => void;
  children: React.ReactNode;
}

const RAIL_ITEMS: Array<{
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  target?: MockupSlideId;
}> = [
  { id: "mail", label: "Mail", icon: Mail, target: "mail" },
  { id: "calendar", label: "Calendar", icon: Calendar, target: "calendar" },
  { id: "meet", label: "Meet", icon: Video, target: "meet" },
  { id: "files", label: "Files", icon: FileText },
  { id: "contacts", label: "Contacts", icon: Users, target: "contacts" },
  { id: "workspace", label: "Workspace", icon: MessageSquare, target: "workspace" },
];

export function SidebarFooter() {
  return (
    <div className="border-t border-[#e5e7eb] px-3 py-2 text-[10px] leading-[1.35] text-[#6b7280] dark:border-[#2b2c30] dark:text-[#7c7e84]">
      <div className="font-medium text-[#374151] dark:text-[#a6a8ae]">
        AirSend Desktop v2.12.1
      </div>
      <div>Powered by Enjoys</div>
    </div>
  );
}

export function DesktopShell({
  activeId,
  onSelect,
  children,
}: DesktopShellProps) {
  return (
    <div className="flex h-[515px] w-full flex-col overflow-hidden rounded-2xl border border-[#d1d5db] bg-[#f4f5f7] text-left text-[#111827] shadow-[0_2px_8px_rgba(0,0,0,0.04),0_22px_54px_-20px_rgba(15,15,16,0.18)] sm:h-[550px] dark:border-[#2b2c30] dark:bg-[#18191c] dark:text-[#e9eaec] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.03)_inset,0_26px_68px_-20px_rgba(0,0,0,0.88)]">
      {/* Top tab bar (~44px matching v2.12.0 dark shots) */}
      <div className="flex h-[42px] shrink-0 items-center justify-between gap-2 border-b border-[#e5e7eb] bg-[#f1f2f4] px-2.5 dark:border-[#2b2c30] dark:bg-[#1a1b1e]">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="hidden shrink-0 items-center gap-1 rounded-md border border-[#d1d5db] bg-white px-2 py-1 text-[11px] font-medium text-[#374151] sm:inline-flex dark:border-[#36383d] dark:bg-[#27282b] dark:text-[#d5d7dc]">
            <span>All accounts</span>
            <ChevronDown className="h-3 w-3 opacity-70" />
          </span>

          <div className="flex min-w-0 items-center gap-1 overflow-x-auto scrollbar-none">
            {MOCKUP_TABS.filter((t) => t.id !== "call")
              .slice(0, 3)
              .map((tab) => {
                const Icon = tab.icon;
                const active = activeId === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelect(tab.id)}
                    className={cn(
                      "inline-flex h-7 max-w-[190px] shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[11px] transition-colors",
                      active
                        ? "border border-[#d1d5db] bg-white font-medium text-[#111827] dark:border-[#34363c] dark:bg-[#1b2e46]/70 dark:text-white"
                        : "font-normal text-[#6b7280] hover:bg-black/[0.04] hover:text-[#111827] dark:text-[#9ca0a8] dark:hover:bg-white/[0.05] dark:hover:text-white"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-3 w-3 shrink-0",
                        active && "text-[#1d7bf2] dark:text-[#60a5fa]"
                      )}
                    />
                    <span className="truncate">{tab.title}</span>
                    {active && <X className="ml-0.5 h-2.5 w-2.5 shrink-0 opacity-60" />}
                  </button>
                );
              })}
            <span
              aria-hidden="true"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#6b7280] dark:text-[#9ca0a8]"
            >
              <Plus className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <span className="relative hidden h-6 w-6 items-center justify-center rounded-full bg-[#1d7bf2] text-[10px] font-semibold text-white sm:inline-flex">
            AM
            <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#f1f2f4] bg-[#10b981] dark:border-[#1a1b1e]" />
          </span>
          <div className="hidden items-center gap-2 text-[#6b7280] sm:flex dark:text-[#9ca0a8]" aria-hidden="true">
            <Minus className="h-3 w-3" />
            <Square className="h-2.5 w-2.5" />
            <X className="h-3.5 w-3.5" />
          </div>
        </div>
      </div>

      {/* Main Body: 50px Left Rail + Module Content */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <nav
          aria-label="AirSend Desktop navigation preview"
          className="hidden w-[50px] shrink-0 flex-col items-center justify-between border-r border-[#e5e7eb] bg-[#f4f5f7] py-2.5 sm:flex dark:border-[#2b2c30] dark:bg-[#18191c]"
        >
          <div className="flex flex-col items-center gap-1.5">
            {RAIL_ITEMS.map(({ id, label, icon: Icon, target }) => {
              const isActive =
                id === activeId || (id === "meet" && activeId === "call");
              return (
                <button
                  key={id}
                  type="button"
                  title={label}
                  onClick={() => target && onSelect(target)}
                  disabled={!target}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-lg transition-colors",
                    isActive
                      ? "bg-[#e8f1fd] text-[#1d7bf2] dark:bg-[#1d314d] dark:text-[#60a5fa]"
                      : target
                        ? "text-[#6b7280] hover:bg-black/[0.04] hover:text-[#111827] dark:text-[#9ca0a8] dark:hover:bg-white/[0.06] dark:hover:text-white"
                        : "cursor-default text-[#9ca3af] opacity-65 dark:text-[#6e7076]"
                  )}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>

          <span
            title="Settings"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6b7280] dark:text-[#8d9098]"
          >
            <Settings className="h-4 w-4" />
          </span>
        </nav>

        <div className="flex min-w-0 flex-1 overflow-hidden">{children}</div>
      </div>
    </div>
  );
}
