"use client"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Archive, Check, ChevronDown, Clock, Flag, FolderInput, Mail, MailMinus, MoreHorizontal, Shield, Trash2, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { useMailStore } from "@/store/mails"
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { CustomEventKey, useCustomEvent } from "@/hooks/use-custom-event"
import { runMailAction, type MailActionRequest } from "@/lib/mail/mail-actions"
import { useParams, useRouter } from "next/navigation"
import { MailActionDialogs } from "./MailActionDialogs"

// One toolbar action: a button, or (with items) a button that opens a menu
type ToolbarAction = {
  key: string
  label: string
  icon: LucideIcon
  destructive?: boolean
  run?: () => void
  items?: { label: string; run: () => void }[]
}

const BTN = "h-7 text-xs rounded-lg gap-1.5 shrink-0"
const BTN_DESTRUCTIVE = "text-destructive hover:text-destructive hover:bg-destructive/10"

function ActionButtonFace({ action }: { action: ToolbarAction }) {
  const Icon = action.icon
  return (
    <>
      <Icon className="w-3.5 h-3.5" />
      {action.label}
      {action.items && <ChevronDown className="w-3 h-3" />}
    </>
  )
}

function InlineAction({ action }: { action: ToolbarAction }) {
  const className = cn(BTN, action.destructive && BTN_DESTRUCTIVE)
  if (!action.items) {
    return (
      <Button variant="ghost" size="sm" className={className} onClick={action.run}>
        <ActionButtonFace action={action} />
      </Button>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className={className}>
          <ActionButtonFace action={action} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="rounded-lg">
        {action.items.map((item) => (
          <DropdownMenuItem key={item.label} className="text-xs" onClick={item.run}>{item.label}</DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function MenuAction({ action }: { action: ToolbarAction }) {
  const Icon = action.icon
  const className = cn("text-xs gap-2", action.destructive && "text-destructive focus:text-destructive")
  if (!action.items) {
    return (
      <DropdownMenuItem className={className} onClick={action.run}>
        <Icon className="w-3.5 h-3.5" /> {action.label}
      </DropdownMenuItem>
    )
  }
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger className={className}>
        <Icon className="w-3.5 h-3.5" /> {action.label}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="rounded-lg">
        {action.items.map((item) => (
          <DropdownMenuItem key={item.label} className="text-xs" onClick={item.run}>{item.label}</DropdownMenuItem>
        ))}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}

export function SpotToolbar() {
  const params = useParams()
  const router = useRouter()
  const checkedItems = useMailStore((s) => s.checkedItems)
  const all_emails = useMailStore((s) => s.all_emails)
  const setCheckedItems = useMailStore((s) => s.setCheckedItems)
  const selected_mailbox = useMailStore((s) => s.selected_mailbox)
  const { listen } = useCustomEvent(CustomEventKey.MailEvents)
  // Every mail action (this toolbar, the row's hover buttons and right-click menu) arrives here.
  const handleImapEvents = useCallback(
    async (data: MailActionRequest) => {
      // The EventBridge re-broadcasts server SyncEvents ({ type, eventId, payload })
      // on this same window event. Those are NOT user actions — sending them back
      // to the API caused a request echo loop for every incoming socket event.
      if (!data || typeof (data as any).action !== "string") return
      await runMailAction(data, selected_mailbox || (params.folder as string), { navigate: router.push })
    },
    [selected_mailbox, params.folder, router]
  )
  const handleSelectAll = useCallback(() => {
    const message_id = all_emails?.map((item) => item.message_id)
    if (message_id && message_id?.length > 0) {
      setCheckedItems(message_id)
    }
  },
    [all_emails, setCheckedItems]
  )
  const handleUnselecteAll = useCallback(() => {
    setCheckedItems([])
  }, [setCheckedItems])
  useEffect(() => {
    const unsubscribe = listen(handleImapEvents)
    return () => { unsubscribe() }
  }, [listen, handleImapEvents])

  // The count as it was while sliding out (the selection is already empty then)
  const lastCount = useRef(0)
  if (checkedItems.length > 0) lastCount.current = checkedItems.length

  const act = (action: MailActionRequest["action"]) => () => handleImapEvents({ action, message_id: checkedItems } as MailActionRequest)
  const actions: ToolbarAction[] = [
    { key: "report", label: "Report", icon: Shield, items: [
      { label: "Report spam", run: act("report_spam") },
      { label: "Report phishing", run: act("report_spam") },
    ] },
    { key: "flag", label: "Flag", icon: Flag, items: [
      { label: "Flag as important", run: act("importance") },
      { label: "Flag for follow-up", run: act("flag") },
    ] },
    { key: "delete", label: "Delete", icon: Trash2, destructive: true, run: act("delete") },
    { key: "archive", label: "Archive", icon: Archive, run: act("archive") },
    { key: "unread", label: "Mark as Unread", icon: Mail, run: act("mark_as_unread") },
    { key: "all-unread", label: "Mark All as Unread", icon: MailMinus, run: act("mark_all_as_unread") },
    { key: "move", label: "Move", icon: FolderInput, run: act("move") },
    { key: "move-all", label: "Move All", icon: FolderInput, run: act("move_all") },
    { key: "snooze", label: "Snooze…", icon: Clock, run: act("snooze") },
    { key: "delete-all", label: "Delete All", icon: Trash2, destructive: true, run: act("delete_all") },
  ]

  // As many actions as fit sit in the row; the rest go into More. An invisible copy of the row gives each button's width.
  const [bar, setBar] = useState<HTMLDivElement | null>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const [visibleCount, setVisibleCount] = useState(actions.length)
  const fit = useCallback(() => {
    const row = measureRef.current
    if (!bar || !row) return
    const widths = Array.from(row.children).map((el) => (el as HTMLElement).offsetWidth + 2) // + the row's gap
    const [selectAllW, ...rest] = widths
    const moreW = rest.pop() ?? 0
    const countW = (bar.querySelector("[data-count]") as HTMLElement | null)?.offsetWidth ?? 0
    const avail = bar.clientWidth - 24 - countW - 16 - selectAllW // padding, count, breathing room
    let used = 0
    let n = 0
    while (n < rest.length) {
      const next = used + rest[n]
      const needsMore = n + 1 < rest.length
      if (next + (needsMore ? moreW : 0) > avail) break
      used = next
      n++
    }
    setVisibleCount(n)
  }, [bar])
  useLayoutEffect(() => {
    if (!bar) return
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(bar)
    return () => observer.disconnect()
  }, [bar, fit, checkedItems.length])

  // The toolbar only shows on the mail list (not the message page), the dialogs everywhere
  if (params.message_id) return <MailActionDialogs />
  const show = checkedItems.length > 0
  const allSelected = checkedItems.length === all_emails?.length
  const inline = actions.slice(0, visibleCount)
  const overflow = actions.slice(visibleCount)

  return (
    <>
      <MailActionDialogs />
      {/* The toolbar takes real space: opening it grows its height, which pushes the list down. It sits above the
          list's own scroll area (desktop), and sticks to the top where the page scrolls instead (phones). */}
      <div className="sticky top-0 z-40 shrink-0">
        <AnimatePresence initial={false}>
          {show && (
            <motion.div
              key="spot-toolbar"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 40, opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
              className="overflow-hidden"
            >
              <div
                ref={setBar}
                className="relative flex items-center justify-between gap-2 w-full bg-background/95 backdrop-blur-xl supports-[backdrop-filter]:bg-background/80 border-b border-border/40 text-foreground px-3 h-10"
              >
                {/* Measuring copy: never seen or clicked */}
                <div ref={measureRef} aria-hidden className="pointer-events-none invisible absolute left-0 top-0 flex gap-0.5">
                  <Button variant="ghost" size="sm" tabIndex={-1} className={BTN}><Check className="w-3.5 h-3.5" />{allSelected ? "Unselect" : "Select All"}</Button>
                  {actions.map((a) => (
                    <Button key={a.key} variant="ghost" size="sm" tabIndex={-1} className={BTN}><ActionButtonFace action={a} /></Button>
                  ))}
                  <Button variant="ghost" size="sm" tabIndex={-1} className={BTN}><MoreHorizontal className="w-3.5 h-3.5" />More<ChevronDown className="w-3 h-3" /></Button>
                </div>

                <div className="flex min-w-0 items-center gap-0.5">
                  <Button variant="ghost" size="sm" className={BTN} onClick={allSelected ? handleUnselecteAll : handleSelectAll}>
                    <Check className="w-3.5 h-3.5" />
                    {allSelected ? "Unselect" : "Select All"}
                  </Button>

                  {inline.map((a) => <InlineAction key={a.key} action={a} />)}

                  {overflow.length > 0 && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className={BTN}>
                          <MoreHorizontal className="w-3.5 h-3.5" />
                          More
                          <ChevronDown className="w-3 h-3" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="w-48 rounded-lg">
                        {overflow.map((a) => <MenuAction key={a.key} action={a} />)}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>

                <span data-count className="shrink-0 text-[11px] text-muted-foreground tabular-nums font-medium">
                  {lastCount.current} selected
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  )
}
