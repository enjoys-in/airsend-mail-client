"use client"

import React, { Suspense, useMemo } from "react"
import { useParams } from "next/navigation"
import { useInboxLayout } from "@/hooks/use-inbox-layout"
import ClientMailCard from "../[folder]/_components/ClientMailCard"
import { Mail } from "lucide-react"

export function MailSplitWrapper({ children }: { children: React.ReactNode }) {
    const params = useParams()
    const hasMessageId = Boolean(params?.message_id)

    const inboxLayout = useInboxLayout()

    const isColumnSplit = inboxLayout === "column"

    if (!isColumnSplit) {
        // Row View: standard 100% full-width view
        // The list scrolls in its own area with its page bar under it; an open mail scrolls here
        return (
            <div className={hasMessageId ? "w-full flex-1 min-w-0 md:min-h-0 md:overflow-y-auto" : "w-full flex-1 min-w-0 md:min-h-0 md:flex md:flex-col"}>
                {children}
            </div>
        )
    }

    // Column Split View (two panes from lg: below that the sidebar leaves too little width, so one pane at a time,
    // as on phones):
    // When on [folder] (no message_id in URL):
    // Left pane is {children} (ClientMailCard), Right pane is Empty Reading Pane on desktop
    if (!hasMessageId) {
        return (
            <div className="flex w-full h-[calc(100vh-80px)] md:h-auto md:flex-1 md:min-h-0 overflow-hidden">
                <div className="w-full lg:w-[300px] xl:w-[380px] 2xl:w-[440px] shrink-0 lg:border-r border-border/50 h-full overflow-y-auto md:overflow-hidden md:flex md:flex-col no-scrollbar">
                    {children}
                </div>
                <div className="hidden lg:flex flex-1 flex-col items-center justify-center p-8 text-center bg-muted/5 select-none border-t border-border/30">
                    <div className="size-16 rounded-3xl bg-muted/60 border border-border/60 flex items-center justify-center mb-4 text-muted-foreground/40 shadow-2xs">
                        <Mail className="size-8 stroke-[1.5]" />
                    </div>
                    <h3 className="text-base font-semibold text-foreground">
                        Select an email to read
                    </h3>
                    <p className="text-xs text-muted-foreground max-w-xs mt-1.5 leading-relaxed">
                        Choose a conversation from the list on the left to view its contents, attachments, and reply.
                    </p>
                </div>
            </div>
        )
    }

    // When on [folder]/[message_id]:
    // Left pane is ClientMailCard on desktop, Right pane is {children} (the message detail)
    return (
        <div className="flex w-full h-[calc(100vh-80px)] md:h-auto md:flex-1 md:min-h-0 overflow-hidden">
            <div className="hidden lg:flex lg:flex-col lg:w-[300px] xl:w-[380px] 2xl:w-[440px] shrink-0 lg:border-r border-border/50 h-full overflow-hidden no-scrollbar">
                <Suspense fallback={null}>
                    <ClientMailCard />
                </Suspense>
            </div>
            <div className="flex-1 flex flex-col h-full overflow-y-auto min-w-0">
                {children}
            </div>
        </div>
    )
}

export default MailSplitWrapper
