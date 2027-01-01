"use client"
import React, { Suspense, useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { useLiveQuery } from 'dexie-react-hooks'
import { db, mailKeyOf } from '@/db'
import { useParams, useSearchParams } from 'next/navigation'
import { useMailStore } from '@/store/mails'

import { API } from '@/lib/api/handler'
import { MailCard } from './MailCard'
import Loading from '../loading'
import { CustomEventKey, useCustomEvent } from '@/hooks/use-custom-event'
import { useAppSelector } from '@/store/hooks'
import { sentenceCase } from 'change-case'
import { GetAllMailsPayload } from '@/lib/types/mail.interface'
import { applyFolderCounts, markListSynced, needsListFetch, refreshFolderIfChanged } from '@/db/mailbox-sync'
import { appSocket } from '@/lib/sockets/socket'
import { ARRIVAL_ECHO_WAIT_MS, isArrivalEcho } from '@/lib/event-bridge/arrival-echo'
import { useInboxCategoryMode } from '@/hooks/use-inbox-category-mode'
import { CATEGORY_LABELS, categoryOf, isCategorizedFolder } from '@/lib/mail/mail-categories'
import { CategoryTabs, useInboxCategoryStore } from './CategoryTabs'
import { motion, useReducedMotion } from 'framer-motion'
import { useSettingsStore } from '@/store/settings'
import { useIsMobile } from '@/hooks/use-mobile'
import { readThreadRow, rowsReadByFolderCount } from '@/lib/mail/thread-row'
import { Button } from '@/components/ui/button'

/** Server default page size of GET /api/v1/get-mails (airsend-api MailDataController). */
/** Conversations per page: Settings, Appearance (composing.conversations_per_page); the API takes 1 to 100. */
const PAGE_SIZES = [25, 50, 100]
const DEFAULT_PAGE_SIZE = 50
const pageSizeOf = (value: unknown) => (PAGE_SIZES.includes(Number(value)) ? Number(value) : DEFAULT_PAGE_SIZE)

/** Whole-folder totals sent with every page; pages are counted in threads (one row per thread). */
type ListMeta = { page: number; limit: number; total_messages: number; unread: number; total_pages: number; has_more: boolean; total_threads?: number }

/** GET /get-mails result is { mails, meta }; an older server returned the bare array. */
function readList(result: any): { mails: any[]; meta: ListMeta | null } {
    if (Array.isArray(result)) return { mails: result, meta: null }
    return { mails: result?.mails ?? [], meta: result?.meta ?? null }
}

/**
 * Thread key — identical to the server's `COALESCE(thread_id, message_id)`.
 * /get-mails pages by THREADS (one row per thread = its latest message), so
 * grouping, de-duping and page math all use this key.
 */
const threadKey = (m: any) => (m?.thread_id || m?.message_id) as string

const isEmptyValue = (v: unknown) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

/**
 * Server row over the cached record. A full (DB) row is authoritative, so an emptied
 * value (e.g. all tags removed) replaces the cached one. Only a partial row — a mail
 * still in the stream, marked `is_partial` by the server — keeps cached values it
 * leaves empty. The marker describes the response, so it is not stored.
 */
function mergeWithCached(cached: any, row: any): any {
    const { is_partial, ...fields } = row
    if (!cached) return fields
    if (is_partial !== true) return { ...cached, ...fields }
    const merged = { ...cached }
    for (const [k, v] of Object.entries(fields)) {
        if (!isEmptyValue(v) || isEmptyValue(cached[k])) merged[k] = v
    }
    return merged
}

/**
 * Structural compare of two mail records (nested values compared by JSON). `id` is skipped:
 * rows served from the stream get a new one on every fetch; mails are identified by message_id.
 */
function isSameMail(a: any, b: any): boolean {
    if (a === b) return true
    if (!a || !b) return false
    const ka = Object.keys(a)
    if (ka.length !== Object.keys(b).length) return false
    for (const k of ka) {
        if (k === 'id') continue
        const va = a[k], vb = b[k]
        if (va === vb) continue
        if (va && vb && typeof va === 'object' && typeof vb === 'object') {
            if (JSON.stringify(va) !== JSON.stringify(vb)) return false
            continue
        }
        return false
    }
    return true
}

/** How long the page must have been in the background before coming back checks the open folder for new mail. */
const RESUME_CHECK_AFTER_MS = 10_000

/** How a row moves to its new place (pinning, unpinning, new mail above it). */
const ROW_MOVE = { type: "spring", stiffness: 520, damping: 42, mass: 0.8 } as const

const ClientMailCard = () => {
    // No sliding for people who asked their system for less motion
    const reduceMotion = useReducedMotion()
    const { folder } = useParams() as { folder: string }
    const searchParams = useSearchParams()
    const setAllEmails = useMailStore((state) => state.setAllEmails)
    const loading = useMailStore((state) => state.loading)
    const setLoading = useMailStore((state) => state.setLoading)
    const { listen } = useCustomEvent(CustomEventKey.SyncMail)
    // Read through a ref in the loaders below, so a change in Settings doesn't rebuild them
    const pageSize = pageSizeOf(useSettingsStore((s) => s.settings?.composing?.conversations_per_page))
    const pageSizeRef = useRef(pageSize)
    pageSizeRef.current = pageSize
    const { listen: listenMailEvents } = useCustomEvent(CustomEventKey.MailEvents)
    const { emit: emitSyncMailCounts } = useCustomEvent(CustomEventKey.SyncMailCounts)
    // Select the primitive only — selecting the whole account object
    // re-rendered the list whenever any account field changed.
    const currAccountEmail = useAppSelector(state => state.accounts.currAccount?.email)
    const activeSharedMailbox = useMailStore(state => state.activeSharedMailbox)
    const email = activeSharedMailbox || currAccountEmail

    const viewKey = email ? `${email.toLowerCase()}::${folder.toLowerCase()}` : null

    // Guard against concurrent / duplicate API calls; a call made meanwhile runs once the current one ends
    const fetchingRef = useRef(false)
    const refetchPendingRef = useRef(false)
    // Folders already fetched from the API (so an empty folder isn't re-fetched in a loop)
    const fetchedKeysRef = useRef<Set<string>>(new Set())
    // Folders whose last page has been reached (no more threads on the server)
    const [exhausted, setExhausted] = useState<Record<string, boolean>>({})
    const [loadingMore, setLoadingMore] = useState(false)
    const loadingMoreRef = useRef(false)
    // Conversations in each folder, as the server counts them (meta.total_threads), for "1–50 of N"
    const [threadTotals, setThreadTotals] = useState<Record<string, number>>({})

    /**
     * Fetch the folder from the API and write it to Dexie.
     * The UI is driven by the live query below, so no manual Zustand updates here.
     */
    const storeInDB = useCallback(async (is_refresh: number = 0) => {
        if (!email) return
        if (fetchingRef.current) {
            refetchPendingRef.current = true
            return
        }
        fetchingRef.current = true
        const key = `${email.toLowerCase()}::${folder.toLowerCase()}`
        try {
            setLoading(true)
            // The list of the mailbox on screen, named in the request: never the one another part of the app (or tab) has open
            const { data } = await API.getAllMailData(`?is_refresh=${is_refresh}&folder=${folder}&page=1&limit=${pageSizeRef.current}`, email)
            if (!data.success) {
                throw new Error("Error fetching emails")
            }
            const { mails: results, meta } = readList(data.result)
            // Normalize folder field to match URL param (case-insensitive Dexie fix)
            const normalized = results.map((m: any) => ({ ...m, folder: folder }))
            const freshIds = new Set(normalized.map((m: any) => m.message_id))
            // /get-mails returns page 1 only: the newest page of threads (Settings: 25, 50 or 100), ONE row
            // per thread (latest message). So we may only prune cached mails that
            // fall inside the returned window and aren't part of a returned thread —
            // otherwise older cached mails / thread siblings would be wiped.
            const freshThreads = new Set(normalized.map(threadKey))
            const mailTime = (m: any) => new Date(m.timestamp || m.created_at || 0).getTime()
            const isFullFolder = meta ? !meta.has_more : normalized.length < pageSizeRef.current
            const oldestFresh = normalized.length > 0
                ? Math.min(...normalized.map(mailTime))
                : -Infinity

            await db.transaction('rw', db.mails, async () => {
                // Remove cached mails of this folder that no longer exist on the server
                const cached = await db.mails
                    .where('receipient').equalsIgnoreCase(email)
                    .filter((m) => (m.folder ?? '').toLowerCase() === folder.toLowerCase())
                    .toArray()
                const staleKeys = cached
                    .filter((m) => !freshIds.has(m.message_id as string))
                    .filter((m) => !freshThreads.has(threadKey(m)))
                    .filter((m) => isFullFolder || mailTime(m) >= oldestFresh)
                    .map(mailKeyOf)
                if (staleKeys.length > 0) await db.mails.bulkDelete(staleKeys as any)
                // The server counts no unread mail here: older cached conversations still showing unread (a folder
                // read elsewhere, or by an older version of this app that left their counts) are read too
                const stale = new Set(staleKeys.map((k) => JSON.stringify(k)))
                const left = cached.filter((m) => !freshIds.has(m.message_id as string) && !stale.has(JSON.stringify(mailKeyOf(m))))
                const healed = rowsReadByFolderCount(left, meta?.unread, oldestFresh, mailTime)
                if (healed.length > 0) {
                    await db.mails.bulkUpdate(healed.map((m) => ({ key: mailKeyOf(m) as any, changes: readThreadRow() as any })))
                }
                if (normalized.length > 0) {
                    // A partial server row (is_partial: a just-sent mail not yet flushed) must
                    // not blank fields the cached copy already has; full rows overwrite.
                    const existing = await db.mails.bulkGet(normalized.map(mailKeyOf) as any)
                    await db.mails.bulkPut(normalized.map((row: any, i: number) => mergeWithCached(existing[i], row)))
                }
            })
            // The sidebar counts come with the list: no separate count request
            if (meta) await applyFolderCounts({ [folder]: { total_count: meta.total_messages, unread_count: meta.unread } }, email)
            await markListSynced(email, folder)
            // The server says whether there is a page 2
            setExhausted((prev) => ({ ...prev, [key]: isFullFolder }))
            if (meta?.total_threads != null) setThreadTotals((prev) => ({ ...prev, [key]: Number(meta.total_threads) }))
        } catch (error) {
            // handle error
        } finally {
            // Mark as fetched even on failure so we show the empty state
            // instead of an endless skeleton / retry loop.
            fetchedKeysRef.current.add(key)
            setLoading(false)
            fetchingRef.current = false
            if (refetchPendingRef.current) {
                refetchPendingRef.current = false
                storeInDBRef.current(1)
            }
        }
    }, [email, folder, setLoading])
    // Latest storeInDB (current folder), for the queued re-run above
    const storeInDBRef = useRef(storeInDB)
    storeInDBRef.current = storeInDB

    /**
     * Load the next page of THREADS. The page number comes from how many
     * threads are on screen (50 threads → page 2, 100 → page 3, ...), so it
     * also works for a list restored from the Dexie cache. Results go to Dexie
     * only; the live query renders them, and grouping by thread key collapses
     * any thread that shows up on two pages (offsets shift as new mail arrives).
     */
    const loadMore = useCallback(async (shownThreadKeys: Set<string>) => {
        if (!email || !viewKey || loadingMoreRef.current || fetchingRef.current) return
        const page = Math.floor(shownThreadKeys.size / pageSizeRef.current) + 1
        if (page < 2) return
        const key = viewKey
        loadingMoreRef.current = true
        setLoadingMore(true)
        try {
            const { data } = await API.getAllMailData(
                `?is_refresh=1&folder=${folder}&page=${page}&limit=${pageSizeRef.current}`,
                email,
            )
            if (!data.success) throw new Error("Error fetching emails")
            const { mails: results, meta } = readList(data.result)
            const normalized = results.map((m) => ({ ...m, folder }))
            const newThreads = normalized.filter((m) => !shownThreadKeys.has(threadKey(m))).length
            if (normalized.length > 0) await db.mails.bulkPut(normalized as any)
            // Last page reached, or nothing new came back (avoids re-requesting the same page)
            const lastPage = meta ? !meta.has_more : results.length < pageSizeRef.current
            if (meta?.total_threads != null) setThreadTotals((prev) => ({ ...prev, [key]: Number(meta.total_threads) }))
            if (lastPage || newThreads === 0) {
                setExhausted((prev) => ({ ...prev, [key]: true }))
            }
        } catch (error) {
            // Not marked exhausted: scrolling to the bottom again retries
        } finally {
            loadingMoreRef.current = false
            setLoadingMore(false)
        }
    }, [email, viewKey, folder])

    /**
     * Dexie is the source of truth: any write to `mails` (socket events, new
     * mail, star/read/delete actions, API sync) re-renders the list automatically.
     * Case-insensitive folder match so socket writes ("INBOX") show in "/inbox".
     */
    const live = useLiveQuery(async () => {
        if (!email) return null
        const mails = await db.mails
            .where('receipient').equalsIgnoreCase(email)
            .filter((m) => (m.folder ?? '').toLowerCase() === folder.toLowerCase())
            .toArray()
        return { key: `${email.toLowerCase()}::${folder.toLowerCase()}`, mails: mails as GetAllMailsPayload[] }
    }, [email, folder])

    // Only trust the live result when it belongs to the folder/account on screen
    // (avoids flashing the previous folder's mails after switching).
    const isReady = !!live && live.key === viewKey

    // Inbox categories as tabs (folders_settings.inbox_categories): the list shows the selected tab's conversations
    const categoryMode = useInboxCategoryMode()
    const tabsOn = categoryMode === "tabs" && isCategorizedFolder(folder)
    const category = useInboxCategoryStore((s) => s.category)

    // Keep object identity for unchanged mails so memoized <MailCard>s don't
    // all re-render when a single record changes.
    const prevMailsRef = useRef<Map<string, GetAllMailsPayload>>(new Map())
    const all_emails = React.useMemo(() => {
        if (!isReady) return null
        const prev = prevMailsRef.current
        const next = live!.mails.map((m) => {
            const p = prev.get(m.message_id)
            return p && isSameMail(p, m) ? p : m
        })
        prevMailsRef.current = new Map(next.map((m) => [m.message_id, m]))
        return next
    }, [live, isReady])

    // Folders whose "needs fetch" flag was already checked by this view
    const checkedKeysRef = useRef<Set<string>>(new Set())
    const [, rerender] = useReducer((n: number) => n + 1, 0)

    // Mirror into Zustand for other consumers (SpotToolbar select-all, actions). Cached
    // mails show at once; the API is called only when the cached list can't be trusted
    // (never fetched, marked stale, or too old: see db/mailbox-sync). New mail, moves and
    // read state are written to Dexie by the socket handlers, not refetched.
    useEffect(() => {
        if (!isReady || !all_emails || !viewKey || !email) return
        // With category tabs, only the tab's mails: select-all and bulk actions must not reach the hidden ones
        setAllEmails(tabsOn ? all_emails.filter((m) => categoryOf(m.tags) === category) : all_emails)
        if (checkedKeysRef.current.has(viewKey)) return
        checkedKeysRef.current.add(viewKey)
        needsListFetch(email, folder).then((needed) => {
            if (needed) {
                storeInDB(1)
            } else {
                fetchedKeysRef.current.add(viewKey)
                rerender()
            }
        })
    }, [isReady, all_emails, viewKey, email, folder, setAllEmails, storeInDB, tabsOn, category])

    // Mail sent from another tab/device, or added by an IMAP client (APPEND): refresh the
    // list when its folder is on screen and the mail isn't listed yet
    useEffect(() => listenMailEvents((event: any) => {
        const id = event?.payload?.messageId ?? event?.payload?.messageIds?.[0]
        const listed = !!id && !!useMailStore.getState().all_emails?.some((m) => m.message_id === id)
        // The echo of a mail already listed (e.g. this tab's own send) needs no refetch
        if (event?.type === 'message.sent' && folder.toLowerCase() === 'sent' && !listed) storeInDB(1)
        if (event?.type === 'message.received' && String(event.payload?.folder ?? '').toLowerCase() === folder.toLowerCase() && !listed) {
            // The IMAP server's echo of new mail: its own push lists it in a moment; reload only if that was missed
            if (isArrivalEcho(event)) {
                setTimeout(() => {
                    if (!useMailStore.getState().all_emails?.some((m) => m.message_id === id)) storeInDB(1)
                }, ARRIVAL_ECHO_WAIT_MS)
            } else {
                storeInDB(1)
            }
        }
        // Read or unread in another tab or device, beyond what this browser could apply to its rows (the event handler
        // then marked the folder stale): the list on screen loads again
        if (event?.type === 'message.flags.read' || event?.type === 'message.flags.unread') {
            if (email) void needsListFetch(email, folder).then((stale) => { if (stale) storeInDB(1) })
        }
        // A copy made over IMAP into the folder on screen: it is a new mail, never cached here
        if (event?.type === 'message.copied' && String(event.payload?.toFolder ?? '').toLowerCase() === folder.toLowerCase()) {
            storeInDB(1)
        }
        if (event?.type === 'message.moved') {
            const from = String(event.payload?.folder ?? event.payload?.fromFolder ?? '').toLowerCase()
            const to = String(event.payload?.targetFolder ?? event.payload?.toFolder ?? '').toLowerCase()
            // Mail moved here that this browser had not cached (a snoozed mail waking up into the inbox)
            if (to === folder.toLowerCase() && !listed) storeInDB(1)
            // A snooze ending (the wake job, or Unsnooze in another tab): mail this browser never cached is
            // not in the local counters, so take both folders' counts from the server
            if (from === 'snoozed' && to) {
                emitSyncMailCounts('snoozed')
                emitSyncMailCounts(to)
            }
        }
    }), [listenMailEvents, storeInDB, folder, email, emitSyncMailCounts])

    useEffect(() => {
        const unsubscribe = listen(() => {
            // Manual sync: always re-fetch
            storeInDB(1)
        })
        return unsubscribe
    }, [listen, storeInDB])

    // Back on screen after RESUME_CHECK_AFTER_MS in the background, the socket reconnected, or the network came back:
    // ask the server for the open folder's counts and reload it when they changed. Phones freeze a hidden tab and its
    // socket, and new mail is pushed once (@@NEW_MAIL, not part of the reconnect replay): mail that came meanwhile never
    // showed, as the cached list is trusted for 30 minutes and phones have no Sync button in a header. One count request.
    useEffect(() => {
        if (!currAccountEmail) return
        let hiddenAt = document.visibilityState === 'hidden' ? Date.now() : 0
        let lostSocket = false
        let checking = false
        const check = async () => {
            if (checking) return
            checking = true
            try {
                const changed = await refreshFolderIfChanged(currAccountEmail, folder, activeSharedMailbox || undefined)
                if (changed) storeInDBRef.current(1)
            } catch {
                // Offline or refused: the next resume or Sync tries again
            } finally {
                checking = false
            }
        }
        const onVisibility = () => {
            if (document.visibilityState === 'hidden') {
                hiddenAt = Date.now()
                return
            }
            if (hiddenAt && Date.now() - hiddenAt >= RESUME_CHECK_AFTER_MS) void check()
            hiddenAt = 0
        }
        const onOnline = () => void check()
        const onDisconnect = () => { lostSocket = true }
        const onConnect = () => {
            if (!lostSocket) return
            lostSocket = false
            void check()
        }
        document.addEventListener('visibilitychange', onVisibility)
        window.addEventListener('online', onOnline)
        appSocket.on('disconnect', onDisconnect)
        appSocket.on('connect', onConnect)
        return () => {
            document.removeEventListener('visibilitychange', onVisibility)
            window.removeEventListener('online', onOnline)
            appSocket.off('disconnect', onDisconnect)
            appSocket.off('connect', onConnect)
        }
    }, [currAccountEmail, folder, activeSharedMailbox])

    // The mail body wasn't found (?no_data=true, e.g. a just-sent mail not flushed to the
    // database yet). Never delete it on the server: tell the user and refetch the list, so a
    // mail that is really gone drops out through the normal sync. Once per message/folder.
    const noDataHandledRef = useRef<string | null>(null)
    useEffect(() => {
        const messageId = searchParams.get('message_id')
        if (!searchParams.get('no_data') || !messageId) {
            noDataHandledRef.current = null
            return
        }
        const handledKey = `${folder}::${messageId}`
        if (!email || noDataHandledRef.current === handledKey) return
        noDataHandledRef.current = handledKey
        toast.info("This message isn't available yet. Try again in a moment.")
        storeInDB(1)
    }, [searchParams, folder, email, storeInDB])

    // Group by thread key (same as the server), keep the latest message of each
    // thread, sort threads newest first. Mails without thread_id are their own thread.
    // Pinned conversations (any of their mails pinned) come first, newest first among them; unpinned, a conversation
    // goes back to its place by date. The rows slide to their new places (motion layout below).
    const sortedEmails = React.useMemo(() => {
        if (!all_emails || all_emails.length === 0) return []
        const time = (m: GetAllMailsPayload) => new Date(m.timestamp || m.created_at || 0).getTime()

        const latestByThread = new Map<string, GetAllMailsPayload>()
        const pinnedThreads = new Set<string>()
        for (const mail of all_emails) {
            const key = threadKey(mail)
            if (mail.is_pinned) pinnedThreads.add(key)
            const current = latestByThread.get(key)
            if (!current || time(mail) > time(current)) latestByThread.set(key, mail)
        }
        return [...latestByThread.values()].sort((a, b) => {
            const pa = pinnedThreads.has(threadKey(a)) ? 1 : 0
            const pb = pinnedThreads.has(threadKey(b)) ? 1 : 0
            return pb - pa || time(b) - time(a)
        })
    }, [all_emails])

    // The tab's conversations (by the category of each conversation's newest mail). Pages still load by the whole
    // inbox: a sparse tab keeps its bottom marker in view, so the next pages load until it fills the screen.
    const shownEmails = React.useMemo(
        () => (tabsOn ? sortedEmails.filter((m) => categoryOf(m.tags) === category) : sortedEmails),
        [tabsOn, sortedEmails, category],
    )
    // Changes with the list's read state: the tabs ask for their unread counts again
    const unreadKey = React.useMemo(() => (all_emails ?? []).filter((m) => !m.is_read).length, [all_emails])

    // ── Load more (infinite scroll by thread pages) ──
    const shownThreadKeys = React.useMemo(
        () => new Set(sortedEmails.map(threadKey)),
        [sortedEmails]
    )
    // A full page on screen and the server hasn't said "last page" yet
    const hasMore = !!viewKey && !exhausted[viewKey] && sortedEmails.length >= pageSize
    const sentinelRef = useRef<HTMLDivElement>(null)
    const loadMoreRef = useRef<() => void>(() => { })
    useEffect(() => {
        loadMoreRef.current = () => loadMore(shownThreadKeys)
    }, [loadMore, shownThreadKeys])

    useEffect(() => {
        const el = sentinelRef.current
        if (!hasMore || !el) return
        // Re-created when the list grows, so a still-visible sentinel
        // (short page / tall screen) triggers the next page too.
        const observer = new IntersectionObserver((entries) => {
            if (entries[0]?.isIntersecting) loadMoreRef.current()
        })
        observer.observe(el)
        return () => observer.disconnect()
        // (not keyed on loadingMore: a failing request would retry in a tight loop)
    }, [hasMore, isReady, sortedEmails.length, shownEmails.length])

    // ── Pages (desktop) ──
    // On a desktop the screen does not scroll: the list scrolls in its own area, one page of conversations at a time,
    // with the page bar under it (Gmail). Phones keep one long list that loads more at its bottom.
    const isMobile = useIsMobile()
    const paged = !isMobile
    const pageKey = `${viewKey ?? ''}::${tabsOn ? category : ''}`
    const [pages, setPages] = useState<Record<string, number>>({})
    const requestedPage = pages[pageKey] ?? 1
    // Past the last page there is to load (mail deleted, a smaller page size): the last one
    const lastLoadedPage = Math.max(1, Math.ceil(shownEmails.length / pageSize))
    const page = hasMore ? requestedPage : Math.min(requestedPage, lastLoadedPage)
    const pageStart = (page - 1) * pageSize
    const pageRows = paged ? shownEmails.slice(pageStart, pageStart + pageSize) : shownEmails
    // Not enough loaded for this page yet: fetch the next server page (a tab may need several, as it shows a part)
    const pageWaiting = paged && hasMore && pageRows.length < pageSize
    useEffect(() => {
        if (pageWaiting && !loadingMore) loadMoreRef.current()
    }, [pageWaiting, loadingMore, shownEmails.length])
    const total = viewKey && exhausted[viewKey]
        ? shownEmails.length
        : !tabsOn && viewKey && threadTotals[viewKey] != null ? Math.max(threadTotals[viewKey], shownEmails.length) : null
    const canPrev = page > 1
    const canNext = pageStart + pageSize < shownEmails.length || hasMore
    const scrollRef = useRef<HTMLDivElement>(null)
    const goToPage = useCallback((next: number) => {
        setPages((prev) => ({ ...prev, [pageKey]: Math.max(1, next) }))
        scrollRef.current?.scrollTo({ top: 0 })
    }, [pageKey])

    // Only show the skeleton when there is nothing to show yet. A background
    // sync (socket replay / sync button) no longer swaps the whole list for a
    // skeleton and back, which caused the list to flicker and remount.
    const awaitingFirstFetch = sortedEmails.length === 0 && !!viewKey && !fetchedKeysRef.current.has(viewKey)
    if (!isReady || (sortedEmails.length === 0 && (loading || awaitingFirstFetch))) return <Loading />

    return <Suspense fallback={<Loading />}>
        <div className="flex flex-col md:h-full md:min-h-0">
        {tabsOn && <div className="shrink-0"><CategoryTabs mailbox={email} refreshKey={unreadKey} /></div>}
        <div ref={scrollRef} className="md:flex-1 md:min-h-0 md:overflow-y-auto">
        {tabsOn && sortedEmails.length > 0 && shownEmails.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
                <p className="text-sm font-medium text-muted-foreground">No mail in {CATEGORY_LABELS[category]}</p>
                {hasMore && (
                    <div ref={sentinelRef} className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
                        {loadingMore && (
                            <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Looking further back…
                            </>
                        )}
                    </div>
                )}
            </div>
        ) : sortedEmails.length > 0 ? (
            <div className="divide-y-0">
                {/* Keyed by conversation, so a row keeps its element when its newest mail changes; layout="position"
                    slides it to its new place when pinning moves it up or unpinning moves it back down */}
                {pageRows.map((item) => (
                    <motion.div
                        key={threadKey(item)}
                        layout="position"
                        initial={false}
                        transition={reduceMotion ? { duration: 0 } : ROW_MOVE}
                    >
                        <MailCard item={item} />
                    </motion.div>
                ))}
                {pageWaiting && pageRows.length === 0 && (
                    <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Loading…
                    </div>
                )}
                {!paged && hasMore && (
                    <div
                        ref={sentinelRef}
                        className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground"
                    >
                        {loadingMore && (
                            <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Loading more…
                            </>
                        )}
                    </div>
                )}
            </div>
        ) : (
            <div className="flex flex-col items-center justify-center h-full py-24 bg-background">
                <div className="h-12 w-12 rounded-2xl bg-muted/50 flex items-center justify-center mb-4">
                    <svg className="h-6 w-6 text-muted-foreground/40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                    </svg>
                </div>
                <p className="text-sm font-medium text-muted-foreground">{sentenceCase(folder)} is empty</p>
                <p className="text-xs text-muted-foreground/50 mt-1">Messages will appear here</p>
            </div>
        )}
        </div>
        {paged && shownEmails.length > 0 && (
            <div className="flex h-10 shrink-0 items-center justify-end gap-1 border-t border-border/60 bg-background px-3 text-xs text-muted-foreground">
                {loadingMore && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" aria-label="Loading" />}
                <span className="tabular-nums" aria-live="polite">
                    {pageRows.length > 0 ? `${(pageStart + 1).toLocaleString()}–${(pageStart + pageRows.length).toLocaleString()}` : '–'}
                    {' of '}
                    {total != null ? total.toLocaleString() : 'many'}
                </span>
                <Button variant="ghost" size="icon" className="ml-1 h-7 w-7" disabled={!canPrev} onClick={() => goToPage(page - 1)} aria-label="Newer">
                    <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" disabled={!canNext} onClick={() => goToPage(page + 1)} aria-label="Older">
                    <ChevronRight className="h-4 w-4" />
                </Button>
            </div>
        )}
        </div>
    </Suspense>

}

export default ClientMailCard