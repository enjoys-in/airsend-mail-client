import React from "react"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Bell, Settings } from 'lucide-react';
import { ScrollArea } from "@/components/ui/scroll-area"
import BreadcrumbInfo from "./breadcrumb"
import { SyncAllButton } from "./syncButton"
import { VoiceCommandButton } from "./voice-command-button"
import Link from "next/link";
import { setHeaderSlot } from "@/components/common/header-slot";
import { ThemeSwitchButton } from "@/components/themes/theme-switch-button";
import { SystemNoticeList, useSystemNoticeCount } from "@/components/system-notifications/SystemNotices";
import { isSettingsKeyAllowed, useSettingsTabAccess } from "./mail/settingsMenu";

/** Icon button used in the header toolbar  */
const HeaderIconBtn = React.memo(({ children, tooltip, href }: {
    children: React.ReactNode; tooltip: string; href?: string
}) => {
    const inner = (
        <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors duration-150"
        >
            {children}
        </Button>
    )
    return (
        <Tooltip delayDuration={100}>
            <TooltipTrigger asChild>
                {href ? <Link href={href}>{inner}</Link> : inner}
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">{tooltip}</TooltipContent>
        </Tooltip>
    )
})
HeaderIconBtn.displayName = "HeaderIconBtn"

export const HeaderV2 = React.memo(() => {
    return (
        <header className="flex h-12 shrink-0 items-center gap-2 sticky top-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60 transition-[width,height] ease-linear group-has-[[data-collapsible=icon]]/sidebar-wrapper:h-11">
            <div className="flex items-center justify-between w-full px-4">
                {/* Left: trigger + breadcrumb */}
                <div className="flex items-center gap-2">
                    <SidebarTrigger className="-ml-1 h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors duration-150" />
                    <Separator orientation="vertical" className="mr-2 h-4 bg-border/40" />
                    <BreadcrumbInfo />
                </div>

                {/* Module breadcrumb/actions (Files, Tasks) portal in here. (No mail search: the app has none, the
                    box searched nothing.) */}
                <div
                    ref={setHeaderSlot}
                    className="flex min-w-0 flex-1 items-center pl-2 empty:hidden"
                />

                {/* Right: actions */}
                <div className="flex items-center gap-1">
                    <VoiceCommandButton />
                    <SyncAllButton />
                    <ThemeSwitchButton />
                    <HeaderIconBtn tooltip="Settings" href="/v2/u/settings">
                        <Settings className="h-4 w-4" />
                    </HeaderIconBtn>
                    <Notifications />
                </div>
            </div>
        </header>
    )
})
HeaderV2.displayName = "HeaderV2"

const Notifications = React.memo(() => {
    // Notices from the AirSend super admin (the banner under this bar shows the top one)
    const noticeCount = useSystemNoticeCount()
    // An organization member's notification settings are their admin's: no link to a tab they don't have
    const settingsAccess = useSettingsTabAccess()
    const canOpenSettings = isSettingsKeyAllowed("notifications", settingsAccess)
    return (
        <DropdownMenu>
            <Tooltip delayDuration={100}>
                <TooltipTrigger asChild>
                    <DropdownMenuTrigger asChild>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="relative h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors duration-150"
                            aria-label={noticeCount ? `Notifications (${noticeCount})` : "Notifications"}
                        >
                            <Bell className="h-4 w-4" />
                            {/* A dot only while there is a notice to read */}
                            {noticeCount > 0 && (
                                <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-red-500 ring-2 ring-background" />
                            )}
                        </Button>
                    </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">Notifications</TooltipContent>
            </Tooltip>

            <DropdownMenuContent className="w-80 rounded-xl p-0 shadow-lg border-border/50" align="end" forceMount>
                <div className="p-4 border-b border-border/40">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-foreground">Notifications</h3>
                        {canOpenSettings && (
                            <Button asChild variant="ghost" size="icon" className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground">
                                <Link href="/v2/u/settings#notifications" aria-label="Notification settings">
                                    <Settings className="h-3.5 w-3.5" />
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>
                <ScrollArea className="h-64">
                    {noticeCount > 0 ? (
                        <SystemNoticeList />
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full py-12 text-center">
                            <Bell className="h-8 w-8 text-muted-foreground/30 mb-3" />
                            <p className="text-sm text-muted-foreground/60">No notifications yet</p>
                        </div>
                    )}
                </ScrollArea>
            </DropdownMenuContent>
        </DropdownMenu>
    )
})
Notifications.displayName = "Notifications"
