import * as React from "react"

import {
    SidebarInset,
    SidebarProvider,
} from "@/components/ui/sidebar"
import { AppSidebarV2 } from "./sidebar"
import { SidebarRightV2 } from "./sidebar-right"
import { HeaderV2 } from "./header";
import { SystemNoticeBanner } from "@/components/system-notifications/SystemNotices";




export default function DesktopLayoutV2({ children }: { children: React.ReactNode }) {
    return (
        <SidebarProvider
            // Narrower on tablets and small laptops, so the page next to the sidebar keeps room
            className="[--app-sidebar-width:320px] xl:[--app-sidebar-width:360px]"
            style={
                {
                    "--sidebar-width": "var(--app-sidebar-width)",
                } as React.CSSProperties
            }
        >
            <AppSidebarV2 />
            <SidebarInset className="!min-h-0 h-svh overflow-y-auto overflow-x-hidden">
                <HeaderV2 />
                {/* Notices from the AirSend super admin (the top one; all of them in the bar's Notifications) */}
                <SystemNoticeBanner />
                {children}
            </SidebarInset>
            {/* <SidebarRightV2 /> */}
        </SidebarProvider>
    )
}




