"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { MessageSquare, Activity, CheckSquare, Users, Search, Pin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useChatStore } from "../_lib/chat-store";
import { useMyPendingTaskCount } from "../../tasks/_lib/my-tasks-store";
import type { SidePanelView } from "../_lib/chat-types";

// ---------------------------------------------------------------------------
// MobileBottomActions — bottom toolbar on phone chat screens. Each button opens its panel in the sheet the workspace
// layout shows below lg (the same sheet the header buttons and "Reply in thread" open), so there is one sheet only.
// ---------------------------------------------------------------------------

export function MobileBottomActions() {
  const { sidePanelView, setSidePanelView, getUnreadNotificationCount } = useChatStore();

  const unreadCount = getUnreadNotificationCount();
  const taskCount = useMyPendingTaskCount();

  // The store toggles: the open panel's button closes it
  const open = (view: Exclude<SidePanelView, null>) => setSidePanelView(view);

  return (
    // pl-14: the theme toggle floats over the bottom-left corner
    <div className="flex h-12 shrink-0 items-center justify-around border-t border-border/40 bg-background pl-14 md:hidden">
      <BarButton label="Thread" active={sidePanelView === "thread"} onClick={() => open("thread")}>
        <MessageSquare className="size-4" />
      </BarButton>
      <BarButton label="Activity" active={sidePanelView === "activity"} onClick={() => open("activity")} badge={unreadCount} badgeClassName="bg-red-500">
        <Activity className="size-4" />
      </BarButton>
      <BarButton label="Tasks" active={sidePanelView === "tasks"} onClick={() => open("tasks")} badge={taskCount} badgeClassName="bg-orange-500">
        <CheckSquare className="size-4" />
      </BarButton>
      <BarButton label="Pinned" active={sidePanelView === "pinned"} onClick={() => open("pinned")}>
        <Pin className="size-4" />
      </BarButton>
      <BarButton label="Members" active={sidePanelView === "members"} onClick={() => open("members")}>
        <Users className="size-4" />
      </BarButton>
      <BarButton label="Search" active={sidePanelView === "search"} onClick={() => open("search")}>
        <Search className="size-4" />
      </BarButton>
    </div>
  );
}

function BarButton({
  label,
  active,
  onClick,
  badge = 0,
  badgeClassName,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  badge?: number;
  badgeClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn("relative size-9", active && "bg-accent text-accent-foreground")}
    >
      {children}
      {badge > 0 && (
        <span
          className={cn(
            "absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full text-[10px] font-bold text-white",
            badgeClassName,
          )}
        >
          {badge > 9 ? "9+" : badge}
        </span>
      )}
    </Button>
  );
}
