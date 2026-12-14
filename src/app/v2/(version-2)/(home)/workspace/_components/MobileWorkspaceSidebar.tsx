"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";
import { unreadRowClass } from "../_lib/sidebar-style";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Hash,
  Volume2,
  Bell,
  ChevronDown,
  ChevronRight,
  Plus,
  Lock,
  Settings,
  Search,
  Menu,
  ArrowLeft,
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useChatStore } from "../_lib/chat-store";
import { getDMPartner } from "../_lib/permissions";
import { useChannelMeetings, type ChannelMeeting } from "../_lib/meet/meeting-state";
import PresenceAvatar from "./PresenceAvatar";
import { CalendarClock, Radio } from "lucide-react";
import type { Channel } from "../_lib/chat-types";
import { settingsPath } from "../_lib/use-access";

// ==========================================================================
// MobileWorkspaceSidebar — sheet-based sidebar for mobile workspace
// ==========================================================================

interface MobileWorkspaceSidebarProps {
  trigger?: React.ReactNode;
}

export default function MobileWorkspaceSidebar({
  trigger,
}: MobileWorkspaceSidebarProps) {
  const pathname = usePathname();
  const {
    teams,
    activeTeamId,
    directMessages,
    members,
    currentUserId,
    setActiveTeam,
    getTeamChannels,
  } = useChatStore();
  // Channels with a meeting on right now (live, or scheduled and about to start) get an icon.
  const channelMeetings = useChannelMeetings();

  const channelMatch = pathname.match(/\/workspace\/c\/([^/]+)/);
  const dmMatch = pathname.match(/\/workspace\/dm\/([^/]+)/);
  const activeChannelId = channelMatch?.[1] ?? null;
  const activeDmId = dmMatch?.[1] ?? null;

  const [searchQuery, setSearchQuery] = useState("");
  const [textOpen, setTextOpen] = useState(true);
  const [voiceOpen, setVoiceOpen] = useState(true);
  const [dmOpen, setDmOpen] = useState(true);
  const router = useRouter();
  const [sheetOpen, setSheetOpen] = useState(false);

  const activeTeam = teams.find((t:any) => t.id === activeTeamId);
  const channels = activeTeamId ? getTeamChannels(activeTeamId) : [];

  const textChannels = channels.filter(
    (c:any) => c.type === "text" || c.type === "announcement",
  );
  const voiceChannels = channels.filter((c:any) => c.type === "voice");

  const filtered = searchQuery.trim()
    ? textChannels.filter((c:any) =>
        c.name.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : textChannels;

  const filteredVoice = searchQuery.trim()
    ? voiceChannels.filter((c:any) =>
        c.name.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : voiceChannels;

  return (
    <>
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetTrigger asChild>
          {trigger || (
            <Button variant="ghost" size="icon" className="size-8 md:hidden">
              <Menu className="size-4" />
            </Button>
          )}
        </SheetTrigger>
        <SheetContent
          side="left"
          className="w-[300px] p-0 flex flex-col"
        >
          <SheetHeader className="border-b p-0">
            <SheetTitle className="sr-only">Workspace</SheetTitle>
            {/* Team switcher */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex h-12 w-full items-center justify-between px-3 text-left hover:bg-accent/50 transition-colors">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-bold text-primary">
                      {activeTeam?.name?.charAt(0) ?? "W"}
                    </span>
                    <span className="truncate text-sm font-semibold">
                      {activeTeam?.name || "Workspace"}
                    </span>
                  </div>
                  <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                {teams.map((t:any) => (
                  <DropdownMenuItem
                    key={t.id}
                    onClick={() => setActiveTeam(t.id)}
                    className={cn(
                      "gap-2",
                      t.id === activeTeamId && "bg-accent font-medium",
                    )}
                  >
                    <span className="flex size-5 shrink-0 items-center justify-center rounded bg-primary/10 text-[10px] font-bold text-primary">
                      {(t.name || "?").charAt(0).toUpperCase()}
                    </span>
                    {t.name}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem className="gap-2">
                  <Plus className="size-3.5" />
                  Create Team
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Separator className="bg-border/40" />

            {/* Search */}
            <div className="px-3 py-2">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search channels..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 pl-7 text-xs"
                />
              </div>
            </div>
          </SheetHeader>

          {/* Channel list */}
          <ScrollArea className="flex-1">
            <div className="px-2 pb-4">
              {/* Text / Announcement Channels */}
              <MobileChannelSection
                title="Channels"
                isOpen={textOpen}
                onToggle={() => setTextOpen(!textOpen)}
              >
                {filtered.map((channel:any) => (
                  <MobileChannelItem
                    key={channel.id}
                    channel={channel}
                    isActive={activeChannelId === channel.id}
                    href={`/v2/workspace/c/${channel.id}`}
                    meeting={channelMeetings.get(channel.id)}
                    onNavigate={() => setSheetOpen(false)}
                  />
                ))}
              </MobileChannelSection>

              {/* Voice Channels */}
              {filteredVoice.length > 0 && (
                <MobileChannelSection
                  title="Voice Channels"
                  isOpen={voiceOpen}
                  onToggle={() => setVoiceOpen(!voiceOpen)}
                >
                  {filteredVoice.map((channel:any) => (
                    <MobileChannelItem
                      key={channel.id}
                      channel={channel}
                      isActive={activeChannelId === channel.id}
                      href={`/v2/workspace/c/${channel.id}`}
                      isVoice
                      meeting={channelMeetings.get(channel.id)}
                      onNavigate={() => setSheetOpen(false)}
                    />
                  ))}
                </MobileChannelSection>
              )}

              <div className="mx-2 my-1">
                <Separator className="bg-border/30" />
              </div>

              {/* Direct Messages */}
              <MobileChannelSection
                title="Direct Messages"
                isOpen={dmOpen}
                onToggle={() => setDmOpen(!dmOpen)}
              >
                {directMessages.map((dm) => {
                  const other = getDMPartner(dm, currentUserId);
                  const isGroup = dm.kind === "group";
                  const resolveCustom = (id?: string, pc?: string) =>
                    pc || (id ? members.find((m) => m.email?.toLowerCase() === id.toLowerCase())?.customStatus : undefined);
                  const dmCustomStatus = isGroup
                    ? dm.participants
                        .filter((p) => !p.unavailable && p.userId?.toLowerCase() !== currentUserId.toLowerCase())
                        .map((p) => {
                          const cs = resolveCustom(p.userId, p.customStatus);
                          return cs ? `${p.displayName}: ${cs}` : null;
                        })
                        .find(Boolean)
                    : resolveCustom(other.userId, other.customStatus);
                  return (
                    <Link
                      key={dm.id}
                      href={`/v2/workspace/dm/${dm.id}`}
                      onClick={() => setSheetOpen(false)}
                      title={dmCustomStatus || undefined}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors",
                        activeDmId === dm.id
                          ? "bg-accent text-accent-foreground"
                          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                        unreadRowClass(dm.unreadCount, activeDmId === dm.id),
                      )}
                    >
                      <PresenceAvatar
                        name={other.displayName || other.username}
                        src={other.avatar}
                        status={other.status}
                        showBadge={dm.kind !== "group"}
                      />
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-xs">
                          {other.displayName}
                        </span>
                        {dmCustomStatus && (
                          <span className="block truncate text-[10px] text-muted-foreground/80">
                            {dmCustomStatus}
                          </span>
                        )}
                      </div>
                      {dm.unreadCount > 0 && (
                        <span className="ml-auto flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                          {dm.unreadCount}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </MobileChannelSection>
            </div>
          </ScrollArea>

          {/* Footer */}
          <div className="border-t border-border/40 p-2">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start gap-2 text-xs"
              onClick={() => {
                setSheetOpen(false);
                if (activeTeamId) router.push(settingsPath.team(activeTeamId));
              }}
            >
              <Settings className="size-3.5" />
              Team Settings
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

// ==========================================================================
// Mobile channel section (collapsible)
// ==========================================================================

function MobileChannelSection({
  title,
  isOpen,
  onToggle,
  children,
}: {
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <Collapsible open={isOpen} onOpenChange={onToggle}>
      <div className="flex items-center justify-between py-2">
        <CollapsibleTrigger asChild>
          <button className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground">
            {isOpen ? (
              <ChevronDown className="size-3" />
            ) : (
              <ChevronRight className="size-3" />
            )}
            {title}
          </button>
        </CollapsibleTrigger>
        <Button variant="ghost" size="icon" className="size-6">
          <Plus className="size-3" />
        </Button>
      </div>
      <CollapsibleContent className="space-y-0.5">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

// ==========================================================================
// Mobile channel item
// ==========================================================================

function MobileChannelItem({
  channel,
  isActive,
  href,
  isVoice,
  meeting,
  onNavigate,
}: {
  channel: Channel;
  isActive: boolean;
  href: string;
  isVoice?: boolean;
  meeting?: ChannelMeeting;
  onNavigate?: () => void;
}) {
  const Icon = isVoice
    ? Volume2
    : channel.type === "announcement"
      ? Bell
      : channel.visibility === "private"
        ? Lock
        : Hash;

  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors",
        isActive
          ? "bg-accent text-accent-foreground font-medium"
          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
        unreadRowClass(channel.unreadCount, isActive),
      )}
    >
      <Icon className="size-4 shrink-0" />
      <span className="truncate text-xs">{channel.name}</span>
      {meeting && (
        <span
          className="shrink-0"
          title={meeting.phase === "live" ? `Live meeting: ${meeting.meeting.title}` : `Meeting starting: ${meeting.meeting.title}`}
        >
          {meeting.phase === "live" ? (
            <Radio className="size-3.5 animate-pulse text-red-500" aria-label="Live meeting" />
          ) : (
            <CalendarClock className="size-3.5 text-amber-500" aria-label="Meeting starting" />
          )}
        </span>
      )}
      {channel.unreadCount > 0 && (
        <span className="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
          {channel.unreadCount}
        </span>
      )}
    </Link>
  );
}
