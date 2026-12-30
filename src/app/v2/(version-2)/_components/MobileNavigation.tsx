"use client";

import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Mail, CalendarDays, Layers, CheckSquare, Video, CircleUser } from "lucide-react";
import { useFeatureAccess } from "@/hooks/use-feature-access";
import { Skeleton } from "@/components/ui/skeleton";
import React from "react";

type TabItem = {
  label: string
  icon: React.ComponentType<{ className?: string }>
  href: string
  matchPath: string
  /** Optional feature-flag key — tab hidden when the flag is false */
  featureKey?: "canAccessCalendar" | "canAccessWorkspace" | "canAccessTasks" | "canAccessMeet"
}

const tabs: TabItem[] = [
  {
    label: "Mail",
    icon: Mail,
    href: "/v2/u/mail/inbox",
    matchPath: "/v2/u/mail",
  },
  {
    label: "Calendar",
    icon: CalendarDays,
    href: "/v2/calender",
    matchPath: "/v2/calender",
    featureKey: "canAccessCalendar",
  },
  {
    label: "Workspace",
    icon: Layers,
    href: "/v2/workspace",
    matchPath: "/v2/workspace",
    featureKey: "canAccessWorkspace",
  },
  {
    label: "Tasks",
    icon: CheckSquare,
    href: "/v2/tasks",
    matchPath: "/v2/tasks",
    featureKey: "canAccessTasks",
  },
  {
    label: "Meet",
    icon: Video,
    href: "/v2/workspace/calls",
    matchPath: "/v2/workspace/calls",
    featureKey: "canAccessMeet",
  },
  // The account's settings (the desktop header's Settings button): on phones the header is gone, so the bar has it
  {
    label: "Profile",
    icon: CircleUser,
    href: "/v2/u/settings",
    matchPath: "/v2/u/settings",
  },
];

const MobileNavigation = () => {
  const pathname = usePathname();
  const router = useRouter();
  const { canAccessCalendar, canAccessWorkspace, canAccessTasks, canAccessMeet, isLoaded } = useFeatureAccess();

  const featureFlagMap = { canAccessCalendar, canAccessWorkspace, canAccessTasks, canAccessMeet } as const;
  const visibleTabs = React.useMemo(
    () => tabs.filter((tab) => {
      if (!tab.featureKey) return true;
      if (!isLoaded) return false;
      return featureFlagMap[tab.featureKey];
    }),
    [isLoaded, canAccessCalendar, canAccessWorkspace, canAccessTasks, canAccessMeet],
  );

  const gatedCount = tabs.filter((tab) => tab.featureKey).length;
  const showSkeletons = !isLoaded;

  return (
    // data-mobile-nav: floating buttons (Compose, support chat, theme switch) sit above this bar (globals.css --mobile-nav-h)
    <nav data-mobile-nav="" className="bottom-0 left-0 right-0 flex h-14 items-center justify-around border-t border-border/40 bg-background px-1">
      {visibleTabs.map((tab) => {
        // Meet owns /v2/workspace/calls and /v2/meet; Workspace the rest of /v2/workspace (as on desktop).
        const isActive =
          tab.matchPath === "/v2/workspace/calls"
            ? pathname.startsWith("/v2/workspace/calls") || pathname.startsWith("/v2/meet")
            : tab.matchPath === "/v2/workspace"
              ? pathname.startsWith("/v2/workspace") && !pathname.startsWith("/v2/workspace/calls")
              : pathname.includes(tab.matchPath);
        return (
          <button
            key={tab.label}
            onClick={() => tab.href !== "#" && router.push(tab.href)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1.5 transition-colors",
              isActive
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <tab.icon className={cn("size-5", isActive && "stroke-[2.5]")} />
            <span className="max-w-full truncate text-[10px] font-medium">{tab.label}</span>
          </button>
        );
      })}
      {showSkeletons && Array.from({ length: gatedCount }, (_, i) => (
        <div key={`skel-${i}`} className="flex flex-col items-center justify-center gap-0.5 px-3 py-1.5">
          <Skeleton className="size-5 rounded" />
          <Skeleton className="h-2.5 w-8 rounded" />
        </div>
      ))}
    </nav>
  );
};

export default MobileNavigation;