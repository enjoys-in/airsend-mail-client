"use client"

import React, { useEffect, useRef, useState } from "react"
import { ChevronDown, ChevronRight, Inbox, Mail, Send, FileText, Trash2, Archive, ShieldAlert, Folder, Users, RefreshCcw, MonitorSmartphone } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { setActiveMailbox, getActiveMailbox } from "@/lib/api/mailbox-context"
import { useSharedMailboxLists } from "@/hooks/use-shared-mailbox-lists"
import { CustomEventKey, useCustomEvent } from "@/hooks/use-custom-event"
import { refreshFolderIfChanged } from "@/db/mailbox-sync"
import { useMailStore, type SharedMailboxItem, type SharedMailboxRole } from "@/store/mails"
import { useAppSelector } from "@/store/hooks"
import { MailboxCount } from "./MailboxCount"
import { mailboxTitle } from "@/lib/mail/mailbox-aliases"
import { Separator } from "@/components/ui/separator"
import { countDisplayKey, countShown, folderColorOf, folderTint, folderTree, shareAccess } from "@/lib/mail/folder-menu"
import { useFolderColorOptions } from "./use-folder-colors"
import { FolderContextMenu } from "./FolderContextMenu"
import { useFolderCountDisplay } from "./use-folder-count-display"
import { useSettingsStore } from "@/store/settings"
import { useFeatureAccess } from "@/hooks/use-feature-access"
import { isSettingsKeyAllowed } from "./settingsMenu"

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

/** onNavigate: a shared folder was opened (the phone menu closes its sheet). */
export function SharedMailboxesSection({ onNavigate }: { onNavigate?: () => void } = {}) {
    const router = useRouter()
    const currAccount = useAppSelector((s) => s.accounts.currAccount)
    const pathname = usePathname()
    const sharedMailboxes = useMailStore((s) => s.sharedMailboxes)
    const activeSharedMailbox = useMailStore((s) => s.activeSharedMailbox)
    const setActiveSharedMailbox = useMailStore((s) => s.setActiveSharedMailbox)
    const selectedMailbox = useMailStore((s) => s.selected_mailbox)
    const setSelectedMailbox = useMailStore((s) => s.setSelectedMailbox)

    const [sectionOpen, setSectionOpen] = useState(true)
    const [expandedBoxes, setExpandedBoxes] = useState<Record<string, boolean>>({})
    /** "<mailbox>/<folder>" being refreshed */
    const [syncing, setSyncing] = useState<string | null>(null)
    const { emit: reloadOpenFolder } = useCustomEvent(CustomEventKey.SyncMail)
    // "Use in your mail app": Settings -> IMAP/SMTP lists each shared mailbox's IMAP login (when that tab is open to this user)
    const setSettingsItem = useSettingsStore((s) => s.setActiveItem)
    const { isRestrictedSettings, isGuest } = useFeatureAccess()
    const canOpenImapSettings = isSettingsKeyAllowed("imap-smtp", isRestrictedSettings, isGuest)
    const openImapSettings = () => {
        setSettingsItem("imap-smtp")
        router.push("/v2/u/settings#imap-smtp")
        onNavigate?.()
    }

    // From IndexedDB through a live query (db/shared-mailboxes.ts): no request here. The list is
    // fetched at sign-in, on Sync and on @@SHARED_MAILBOX_UPDATED, and shows here as soon as it is written.
    const accountEmail = currAccount?.email ?? null
    const { modeOf } = useFolderCountDisplay(accountEmail)
    const colorOptions = useFolderColorOptions()
    const shared = useSharedMailboxLists(accountEmail)
    // The selection below follows which mailboxes are shared and how, not their counts
    const listKey = shared ? shared.list.map((m) => `${m.owner_email}:${m.role}`).join("|") : null
    const listRef = useRef(shared?.list)
    useEffect(() => { listRef.current = shared?.list })
    // Read by the effect below without re-running it on every navigation
    const pathnameRef = useRef(pathname)
    useEffect(() => { pathnameRef.current = pathname }, [pathname])

    useEffect(() => {
        const list = listRef.current
        if (listKey === null || !list || !accountEmail) return
        // Only a list a sync wrote may take a selection away (not the empty list of an account never synced here).
        // Data of a mailbox no longer listed is dropped by the sync (db/shared-mailboxes.ts).
        const confirmed = !!shared?.synced

        // Restore the shared mailbox this tab had open (per tab, lib/api/mailbox-context) or auto-open the first one for guests
        const cookieMailbox = getActiveMailbox()
        const matched = cookieMailbox
            ? list.find((m) => m.owner_email.toLowerCase() === cookieMailbox.toLowerCase())
            : null

        if (matched) {
            setActiveSharedMailbox(matched.owner_email, matched.role)
            setExpandedBoxes((prev) => ({ ...prev, [matched.owner_email]: true }))
        } else if (currAccount?.account_origin === "guest" && list.length > 0) {
            const first = list[0]
            setActiveMailbox(first.owner_email)
            setActiveSharedMailbox(first.owner_email, first.role)
            setExpandedBoxes((prev) => ({ ...prev, [first.owner_email]: true }))
            const firstFolder = first.folders[0]?.path?.toLowerCase() || "inbox"
            setSelectedMailbox(firstFolder)
            const path = pathnameRef.current
            if (path === "/v2/u/mail" || path === "/v2/u/mail/") {
                router.replace(`/v2/u/mail/${firstFolder}`)
            }
        } else if (cookieMailbox && confirmed) {
            setActiveMailbox(null)
            setActiveSharedMailbox(null, null)
        }
    }, [listKey, shared?.synced, accountEmail, currAccount?.account_origin, setActiveSharedMailbox, setSelectedMailbox, router])

    // Only mailboxes there is something to open in (a share limited to folders that no longer exist lists none),
    // never the account itself. None: no heading, no divider, nothing.
    const me = (accountEmail ?? "").trim().toLowerCase()
    const visibleMailboxes = (sharedMailboxes ?? []).filter(
        (box) => (box.folders?.length ?? 0) > 0 && box.owner_email.trim().toLowerCase() !== me,
    )
    if (visibleMailboxes.length === 0) return null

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
        onNavigate?.()
    }

    /** Refresh icon of a folder, as in the main mailbox: loads it again only when its counts on the server changed. */
    const refreshFolder = async (box: SharedMailboxItem, folderPath: string) => {
        setSyncing(`${box.owner_email}/${folderPath}`)
        try {
            const changed = await refreshFolderIfChanged(accountEmail, folderPath, box.owner_email)
            const onScreen =
                useMailStore.getState().activeSharedMailbox?.toLowerCase() === box.owner_email.toLowerCase() &&
                pathnameRef.current.toLowerCase().split("/")[4] === folderPath
            if (changed && onScreen) reloadOpenFolder()
        } catch (error) {
            console.log(error)
        } finally {
            setSyncing(null)
        }
    }

    return (
        <>
        {/* The divider from the Folders and Labels lists above (a guest has neither): only when this section shows */}
        {currAccount?.account_origin !== "guest" && (
            <div className="mx-4 my-1">
                <Separator className="bg-border/30" />
            </div>
        )}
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
                    {visibleMailboxes.map((box) => {
                        const isBoxActive = activeSharedMailbox?.toLowerCase() === box.owner_email.toLowerCase()
                        const isOpen = expandedBoxes[box.owner_email] ?? isBoxActive
                        // What this share allows (as the API checks it), and its sub-folders under their parent
                        const access = shareAccess(box.role, box.scope_type)
                        const parents = new Set(box.folders.map((f) => f.parent_id).filter((p): p is number => typeof p === "number"))
                        // All the mailbox's mail, shown faint next to its unread pill (as on desktop)
                        const boxTotal = box.folders.reduce((sum, f) => sum + (Number(f.total_count) || 0), 0)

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
                                    <div className="min-w-0 flex-1" title={box.shared_by ? `Shared by ${box.shared_by_name || box.shared_by}` : undefined}>
                                        <div className="text-[12.5px] truncate">{box.name || box.owner_email}</div>
                                    </div>
                                    <MailboxCount count={box.unread_count} unread total={boxTotal} />
                                </button>

                                {isOpen && (
                                    <div className="pl-4 space-y-0.5">
                                        <div className="flex items-center justify-between px-2 py-0.5 text-[10px] text-muted-foreground/70">
                                            <span className="truncate">{box.owner_email}</span>
                                            <span className="shrink-0 rounded bg-muted px-1.5 py-0.2 font-medium text-[9px] uppercase">
                                                {ROLE_BADGE[box.role]}
                                            </span>
                                        </div>
                                        {box.shared_by && (
                                            <div className="truncate px-2 pb-0.5 text-[10px] text-muted-foreground/70" title={box.shared_by}>
                                                Shared by {box.shared_by_name || box.shared_by}
                                            </div>
                                        )}
                                        {canOpenImapSettings && (
                                            <button
                                                type="button"
                                                onClick={openImapSettings}
                                                className="flex items-center gap-1 px-2 pb-0.5 text-[10px] text-muted-foreground/70 hover:text-foreground transition-colors"
                                            >
                                                <MonitorSmartphone size={11} className="shrink-0" />
                                                Use in your mail app
                                            </button>
                                        )}
                                        {folderTree(box.folders).map(({ item: folder, depth }) => {
                                            const folderLower = folder.path.toLowerCase()
                                            const isFolderSelected =
                                                isBoxActive &&
                                                (selectedMailbox === folderLower || pathname.includes(`/v2/u/mail/${folderLower}`))

                                            const isSyncing = syncing === `${box.owner_email}/${folderLower}`

                                            const mode = modeOf(countDisplayKey(folderLower, box.owner_email))
                                            const tint = folderTint(folderColorOf(folder, box.folders, colorOptions))
                                            const shown = countShown(folder, mode)
                                            const kind = folder.is_system ? "mailbox" : String(folder.type).toUpperCase() === "LABEL" ? "label" : "folder"

                                            return (
                                                <FolderContextMenu
                                                    key={`${box.owner_email}-${folder.id}`}
                                                    kind={kind}
                                                    folder={{ ...folder, label: mailboxTitle(folder) }}
                                                    hasChildren={parents.has(folder.id)}
                                                    mailbox={box.owner_email}
                                                    access={access}
                                                >
                                                    <div
                                                        style={depth > 0 ? { paddingLeft: `${0.5 + depth * 0.875}rem` } : undefined}
                                                        className={cn(
                                                            "group/folder flex items-center gap-1 w-full h-7 px-2 rounded-md text-[12.5px] transition-colors",
                                                            isFolderSelected
                                                                ? "bg-accent text-accent-foreground font-medium"
                                                                : "text-muted-foreground hover:bg-accent/40 hover:text-foreground",
                                                        )}
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSelectSharedFolder(box, folderLower)}
                                                            className="flex h-full min-w-0 flex-1 items-center gap-2 text-left"
                                                        >
                                                            <span
                                                                className="flex shrink-0"
                                                                style={tint ? { color: tint } : undefined}
                                                            >
                                                                <FolderIcon path={folderLower} />
                                                            </span>
                                                            <span className="truncate">{mailboxTitle(folder)}</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            aria-label={`Refresh ${mailboxTitle(folder)}`}
                                                            disabled={isSyncing}
                                                            onClick={() => void refreshFolder(box, folderLower)}
                                                            className={cn(
                                                                "shrink-0 rounded p-0.5 text-muted-foreground/50 opacity-0 transition duration-150 hover:text-foreground focus-visible:opacity-100 group-hover/folder:opacity-100",
                                                                isSyncing && "opacity-100",
                                                            )}
                                                        >
                                                            <RefreshCcw size={12} className={isSyncing ? "animate-spin" : ""} />
                                                        </button>
                                                        {/* auto: the unread pill and all the mail, as the mailbox row and desktop show them */}
                                                        <MailboxCount count={shown.count} unread={shown.unread} total={mode === "auto" ? folder.total_count : undefined} />
                                                    </div>
                                                </FolderContextMenu>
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
        </>
    )
}
