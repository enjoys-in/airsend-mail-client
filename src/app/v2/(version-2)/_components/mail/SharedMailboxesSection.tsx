"use client"

import React, { useEffect, useRef, useState } from "react"
import { ChevronDown, ChevronRight, Inbox, Mail, Send, FileText, Trash2, Archive, ShieldAlert, Folder, Users } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { API } from "@/lib/api/handler"
import { setActiveMailbox, getActiveMailbox } from "@/lib/api/mailbox-context"
import { keepOnlyMailboxes } from "@/lib/mail/load-raw-mail"
import { useMailStore, type SharedMailboxItem, type SharedMailboxRole } from "@/store/mails"
import { useAppSelector } from "@/store/hooks"
import Badge from "@/components/common/badges"

const ROLE_BADGE: Record<SharedMailboxRole, string> = {
    read: "Read",
    manage: "Manage",
    send_as: "Send As",
}

function FolderIcon({ path }: { path: string }) {
    const p = path.toLowerCase()
    if (p === "inbox") return <Inbox size={14} />
    if (p === "sent") return <Send size={14} />
    if (p === "drafts") return <FileText size={14} />
    if (p === "deleted") return <Trash2 size={14} />
    if (p === "archive") return <Archive size={14} />
    if (p === "spam") return <ShieldAlert size={14} />
    return <Folder size={14} />
}

export function SharedMailboxesSection() {
    const router = useRouter()
    const pathname = usePathname()
    const currAccount = useAppSelector((s) => s.accounts.currAccount)
    // Read by the fetch below without refetching when it changes
    const accounts = useAppSelector((s) => s.accounts.accounts)
    const accountsRef = useRef(accounts)
    useEffect(() => { accountsRef.current = accounts }, [accounts])
    const sharedMailboxes = useMailStore((s) => s.sharedMailboxes)
    const setSharedMailboxes = useMailStore((s) => s.setSharedMailboxes)
    const activeSharedMailbox = useMailStore((s) => s.activeSharedMailbox)
    const setActiveSharedMailbox = useMailStore((s) => s.setActiveSharedMailbox)
    const selectedMailbox = useMailStore((s) => s.selected_mailbox)
    const setSelectedMailbox = useMailStore((s) => s.setSelectedMailbox)

    const [sectionOpen, setSectionOpen] = useState(true)
    const [expandedBoxes, setExpandedBoxes] = useState<Record<string, boolean>>({})

    useEffect(() => {
        if (!currAccount?.email) return
        let cancelled = false
        API.getSharedMailboxes()
            .then(({ data }) => {
                if (cancelled || !data?.success) return
                const list: SharedMailboxItem[] = Array.isArray(data.result) ? data.result : []
                setSharedMailboxes(list)
                // Cached mail of a shared mailbox the user can no longer open goes
                void keepOnlyMailboxes([currAccount.email, ...(accountsRef.current ?? []).map((a) => a.email), ...list.map((m) => m.owner_email)])

                // Restore cookie-selected shared mailbox or auto-open first shared mailbox for guests
                const cookieMailbox = getActiveMailbox()
                const matched = cookieMailbox
                    ? list.find((m) => m.owner_email.toLowerCase() === cookieMailbox.toLowerCase())
                    : null

                if (matched) {
                    setActiveSharedMailbox(matched.owner_email, matched.role)
                    setExpandedBoxes((prev) => ({ ...prev, [matched.owner_email]: true }))
                } else if (currAccount.account_origin === "guest" && list.length > 0) {
                    const first = list[0]
                    setActiveMailbox(first.owner_email)
                    setActiveSharedMailbox(first.owner_email, first.role)
                    setExpandedBoxes((prev) => ({ ...prev, [first.owner_email]: true }))
                    const firstFolder = first.folders[0]?.path?.toLowerCase() || "inbox"
                    setSelectedMailbox(firstFolder)
                    if (pathname === "/v2/u/mail" || pathname === "/v2/u/mail/") {
                        router.replace(`/v2/u/mail/${firstFolder}`)
                    }
                } else if (cookieMailbox) {
                    setActiveMailbox(null)
                    setActiveSharedMailbox(null, null)
                }
            })
            .catch(() => { })
        return () => {
            cancelled = true
        }
    }, [currAccount?.email, currAccount?.account_origin, setSharedMailboxes, setActiveSharedMailbox, setSelectedMailbox, pathname, router])

    if (!sharedMailboxes || sharedMailboxes.length === 0) return null

    const toggleBox = (ownerEmail: string) => {
        setExpandedBoxes((prev) => ({ ...prev, [ownerEmail]: !prev[ownerEmail] }))
    }

    const handleSelectSharedFolder = (box: SharedMailboxItem, folderPath: string) => {
        const cleanPath = folderPath.toLowerCase()
        setActiveMailbox(box.owner_email)
        setActiveSharedMailbox(box.owner_email, box.role)
        setSelectedMailbox(cleanPath)
        setExpandedBoxes((prev) => ({ ...prev, [box.owner_email]: true }))
        router.push(`/v2/u/mail/${cleanPath}`)
    }

    return (
        <div className="space-y-1 px-2 pt-1">
            <button
                type="button"
                onClick={() => setSectionOpen((o) => !o)}
                className="flex items-center gap-2 w-full h-7 px-1 text-xs font-medium uppercase tracking-wider text-muted-foreground/70 hover:text-muted-foreground transition-colors"
            >
                <Users size={13} />
                <span>Shared Mailboxes</span>
                <ChevronDown
                    size={13}
                    className={cn("ml-auto transition-transform duration-200", sectionOpen ? "rotate-0" : "-rotate-90")}
                />
            </button>

            {sectionOpen && (
                <div className="space-y-1">
                    {sharedMailboxes.map((box) => {
                        const isBoxActive = activeSharedMailbox?.toLowerCase() === box.owner_email.toLowerCase()
                        const isOpen = expandedBoxes[box.owner_email] ?? isBoxActive

                        return (
                            <div key={box.owner_email} className="space-y-0.5">
                                <button
                                    type="button"
                                    onClick={() => toggleBox(box.owner_email)}
                                    className={cn(
                                        "flex items-center gap-1.5 w-full h-8 px-2 rounded-lg text-left transition-colors",
                                        isBoxActive
                                            ? "bg-accent/70 text-foreground font-medium"
                                            : "text-muted-foreground hover:bg-accent/40 hover:text-foreground",
                                    )}
                                >
                                    {isOpen ? <ChevronDown size={13} className="shrink-0" /> : <ChevronRight size={13} className="shrink-0" />}
                                    <Mail size={13} className="shrink-0 text-primary/80" />
                                    <div className="min-w-0 flex-1">
                                        <div className="text-[12.5px] truncate">{box.name || box.owner_email}</div>
                                    </div>
                                    {box.unread_count > 0 && (
                                        <Badge text={String(box.unread_count)} className="text-[10px]" />
                                    )}
                                </button>

                                {isOpen && (
                                    <div className="pl-4 space-y-0.5">
                                        <div className="flex items-center justify-between px-2 py-0.5 text-[10px] text-muted-foreground/70">
                                            <span className="truncate">{box.owner_email}</span>
                                            <span className="shrink-0 rounded bg-muted px-1.5 py-0.2 font-medium text-[9px] uppercase">
                                                {ROLE_BADGE[box.role]}
                                            </span>
                                        </div>
                                        {box.folders.map((folder) => {
                                            const folderLower = folder.path.toLowerCase()
                                            const isFolderSelected =
                                                isBoxActive &&
                                                (selectedMailbox === folderLower || pathname.includes(`/v2/u/mail/${folderLower}`))

                                            return (
                                                <button
                                                    type="button"
                                                    key={`${box.owner_email}-${folder.id}`}
                                                    onClick={() => handleSelectSharedFolder(box, folderLower)}
                                                    className={cn(
                                                        "flex items-center justify-between w-full h-7 px-2 rounded-md text-[12.5px] transition-colors",
                                                        isFolderSelected
                                                            ? "bg-accent text-accent-foreground font-medium"
                                                            : "text-muted-foreground hover:bg-accent/40 hover:text-foreground",
                                                    )}
                                                >
                                                    <span className="flex items-center gap-2 min-w-0">
                                                        <FolderIcon path={folderLower} />
                                                        <span className="truncate">{folder.title}</span>
                                                    </span>
                                                    {folder.unread_count > 0 && (
                                                        <Badge text={String(folder.unread_count)} className="text-[10px]" />
                                                    )}
                                                </button>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
