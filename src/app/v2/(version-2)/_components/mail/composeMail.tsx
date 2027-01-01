"use client";

import React, { Fragment } from "react";
import { usePathname, useParams } from "next/navigation";
import { X, Minus, Maximize2, Minimize2, Pen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useMultiTabStore } from "@/store/settings/multiTabSystem";
import { useSettingsStore } from "@/store/settings";
import { useMailStore } from "@/store/mails";

/** Composing from a shared mailbox needs Send As; your own mailboxes always can. */
function useCanCompose() {
    const activeSharedMailbox = useMailStore((s) => s.activeSharedMailbox);
    const activeSharedRole = useMailStore((s) => s.activeSharedRole);
    return !activeSharedMailbox || activeSharedRole === "send_as";
}

const NO_SEND_AS = "Read/Manage permission only — Send As required to compose from this shared mailbox";

/** The mail sidebar's Compose button (tablet and desktop: the sidebar is hidden on phones). */
export default function ComposeButton() {
    const canCompose = useCanCompose();
    const createTab = useMultiTabStore((s) => s.createTab);
    return (
        <Button
            onClick={() => createTab()}
            disabled={!canCompose}
            title={!canCompose ? NO_SEND_AS : undefined}
            className="flex items-center justify-center gap-2 w-full h-9 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 shadow-sm transition-all duration-150 disabled:opacity-50"
        >
            <Pen className="h-3.5 w-3.5" />
            <span>Compose</span>
        </Button>
    );
}

/**
 * Phones only: a floating Compose button on the mail list (the sidebar with the Compose button is hidden there).
 * Not on an open message (it would cover the reply box) nor while a composer is open. `data-mobile-compose`
 * lets the support chat launcher move up above it (globals.css).
 */
export function MobileComposeButton() {
    const canCompose = useCanCompose();
    const params = useParams();
    const createTab = useMultiTabStore((s) => s.createTab);
    const composing = useMultiTabStore((s) => s.visibleTabs.length > 0);
    const hasMinimized = useMultiTabStore((s) => s.minimizedTabs.length > 0);
    if (params?.message_id || composing || !canCompose) return null;
    return (
        <Button
            data-mobile-compose=""
            data-raised={hasMinimized ? "" : undefined}
            onClick={() => createTab()}
            aria-label="Compose"
            className={cn(
                "fixed right-5 z-40 h-14 gap-2 rounded-2xl px-5 text-sm font-semibold shadow-lg md:hidden",
                // Above the minimized composer tabs, which sit on the bottom edge
                // and above the app's bottom tab bar (--mobile-nav-h, globals.css)
                hasMinimized
                    ? "bottom-[calc(var(--mobile-nav-h,0px)+3.25rem+env(safe-area-inset-bottom))]"
                    : "bottom-[calc(var(--mobile-nav-h,0px)+1rem+env(safe-area-inset-bottom))]",
            )}
        >
            <Pen className="size-4" />
            <span>Compose</span>
        </Button>
    );
}

/** Routes where composer windows are open: the mail views, as before (leaving mail closes them). */
function isMailRoute(pathname: string) {
    return pathname.includes("/v2/u/mail") || pathname.includes("/v2/u/compose") || pathname.startsWith("/v2/u/scheduled") || pathname.startsWith("/v2/u/follow-ups");
}

/**
 * The open composer windows (new mail, reply, forward, a scheduled draft). Mounted in the app shell, not in the mail
 * sidebar, so they show at every width: the sidebar is hidden on phones, and the windows hid with it. On phones a
 * window fills the screen.
 */
export function ComposerWindows() {
    const pathname = usePathname() ?? "";
    const {
        setFocusedTab,
        tabs,
        visibleTabs,
        minimizedTabs,
        fullscreenTab,
        closeTab,
        minimizeTab,
        restoreTab,
        toggleFullscreen,
    } = useMultiTabStore();

    const composerLayout = useSettingsStore((s) => s.settings?.personalization?.composer_layout)
        || (typeof window !== "undefined" ? (localStorage.getItem("airsend_composer_layout") as "normal" | "maximized") : null)
        || "normal";
    const isPreferredMaximized = composerLayout === "maximized";

    if (!isMailRoute(pathname)) return null;

    return (
        <Fragment>
            {/* Backdrop for focused modal mode */}
            {isPreferredMaximized && visibleTabs.length > 0 && !fullscreenTab && (
                <div
                    className="fixed inset-0 bg-background/60 backdrop-blur-xs z-[55] animate-in fade-in duration-200"
                    onClick={() => visibleTabs[0] && minimizeTab(visibleTabs[0].id)}
                />
            )}

            {/* Tabs container */}
            <div className={cn(
                "fixed z-50 flex items-end gap-2",
                isPreferredMaximized && visibleTabs.length > 0 && !fullscreenTab
                    ? "inset-0 pointer-events-none flex items-center justify-center p-4 sm:p-8"
                    : cn(
                        "bottom-0 right-4 max-sm:left-2 max-sm:right-2 max-sm:flex-wrap max-sm:justify-end",
                        // Only minimized tabs (an open window fills the phone screen): above the bottom tab bar
                        visibleTabs.length === 0 && "bottom-[var(--mobile-nav-h,0px)]",
                    )
            )}>
                {/* Minimized tabs */}
                {minimizedTabs.map((tabId) => {
                    const tab = tabs.find((t) => t.id === tabId);
                    if (!tab) return null;

                    return (
                        <Button
                            key={`min-${tabId}`}
                            variant="secondary"
                            size="sm"
                            className="pointer-events-auto truncate max-w-[160px] h-9 rounded-t-xl rounded-b-none text-xs font-medium shadow-md border border-b-0 bg-card hover:bg-muted/80 text-foreground flex items-center gap-1.5 px-3"
                            onClick={() => restoreTab(tabId)}
                        >
                            <span className="size-1.5 rounded-full bg-primary/70 shrink-0" />
                            <span className="truncate">{tab.title || "New message"}</span>
                        </Button>
                    );
                })}

                {/* Every tab stays mounted: a minimized or queued one is only hidden, so what was written in it
                    (and its draft session) survives restoring it. Shown ones keep their visibleTabs order. */}
                {tabs.map((tab) => {
                    const shownAt = visibleTabs.findIndex((t) => t.id === tab.id);
                    const isFullscreen = fullscreenTab?.id === tab.id;
                    const isModalCentered = isPreferredMaximized && !fullscreenTab;
                    return (
                        <Card
                            key={tab.id}
                            aria-hidden={shownAt < 0 || undefined}
                            style={{ order: shownAt + 1 }}
                            className={cn(
                                "flex flex-col shadow-2xl transition-all duration-200 overflow-hidden pointer-events-auto bg-background border border-border/80 ring-1 ring-black/5 dark:ring-white/5",
                                isFullscreen
                                    ? "fixed inset-2 sm:inset-4 z-[60] mt-12 sm:mt-14 rounded-2xl border"
                                    : isModalCentered
                                        ? "w-full max-w-3xl h-[85vh] max-h-[780px] rounded-2xl border shadow-2xl"
                                        : "w-full sm:w-[620px] md:w-[680px] h-[80vh] min-h-[500px] max-h-[760px] rounded-t-2xl rounded-b-none border-b-0",
                                // Phones: every open window fills the screen
                                "max-sm:fixed max-sm:inset-0 max-sm:z-[60] max-sm:m-0 max-sm:h-[100dvh] max-sm:min-h-0 max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:rounded-none max-sm:border-0 max-sm:pb-[env(safe-area-inset-bottom)]",
                                shownAt < 0 && "!hidden"
                            )}
                        >
                            {/* Tab Header */}
                            <div className="bg-card/95 backdrop-blur-md border-b border-border/70 flex justify-between items-center h-10 max-sm:h-12 px-3.5 shrink-0 select-none text-foreground">
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                    <span className="size-2 rounded-full bg-primary/70 shrink-0" />
                                    <span className="text-xs sm:text-sm font-semibold tracking-tight truncate text-foreground">
                                        {tab.title || "New message"}
                                    </span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0 ml-2">
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        onClick={() => toggleFullscreen(tab.id)}
                                        className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted/70 rounded-lg transition-colors max-sm:hidden"
                                        title={isFullscreen ? "Restore window" : "Maximize"}
                                    >
                                        {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                                    </Button>
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        onClick={() => minimizeTab(tab.id)}
                                        className="h-7 w-7 max-sm:h-9 max-sm:w-9 text-muted-foreground hover:text-foreground hover:bg-muted/70 rounded-lg transition-colors"
                                        title="Minimize"
                                    >
                                        <Minus className="w-3.5 h-3.5 max-sm:size-4" />
                                    </Button>
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        onClick={() => closeTab(tab.id)}
                                        className="h-7 w-7 max-sm:h-9 max-sm:w-9 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                                        title="Close"
                                    >
                                        <X className="w-3.5 h-3.5 max-sm:size-4" />
                                    </Button>
                                </div>
                            </div>

                            {/* Tab Content */}
                            <CardContent
                                className={cn(
                                    "p-0 flex-1 overflow-auto flex flex-col min-h-0",
                                    isFullscreen ? "h-full" : "h-[calc(100%-40px)]"
                                )}
                                onFocus={() => setFocusedTab(tab.id)}
                            >
                                {tab.content}
                            </CardContent>
                        </Card>
                    );
                })}
            </div>
        </Fragment>
    );
}
