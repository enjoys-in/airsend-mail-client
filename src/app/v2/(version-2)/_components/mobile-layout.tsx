"use client";
import React, { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { usePathname, useSearchParams } from "next/navigation";
import { ScrollArea } from "@/components/ui/scroll-area";
import MobileNavigation from "./MobileNavigation";
import { SystemNoticeBanner } from "@/components/system-notifications/SystemNotices";

export const MobileLayoutV2 = ({ children }: { children: ReactNode }) => {
    const pathname = usePathname();
    const params = useSearchParams();
    const mailId = params.get("id");

    // Hide bottom nav when viewing a specific mail, channel conversation, or DM
    const isConversationView =
        !!mailId ||
        /\/workspace\/(c|dm)\//.test(pathname);

    return (
        <div className="flex flex-col w-full h-svh">
            <main className="flex flex-1 flex-col overflow-hidden">
                <ScrollArea className={cn(
                    "h-[calc(100svh-3.5rem)]",
                    // Radix lays the content out as display:table (min-width 100%), which grows to fit long text: mail
                    // rows ran off the right edge instead of truncating. A block keeps the content at the screen's width.
                    "[&>[data-radix-scroll-area-viewport]>div]:!block"
                )}>
                    {/* Notices from the AirSend super admin */}
                    <SystemNoticeBanner />
                    {children}
                </ScrollArea>
            </main>
            <MobileNavigation />
        </div>
    );
};