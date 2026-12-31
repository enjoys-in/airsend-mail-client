"use client"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Archive, Check, ChevronDown, Clock, Flag, MoreHorizontal, RefreshCw, Shield, Trash2 } from "lucide-react"
import { useMailStore } from "@/store/mails"
import { useCallback, useEffect, useRef } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { CustomEventKey, useCustomEvent } from "@/hooks/use-custom-event"
import { runMailAction, type MailActionRequest } from "@/lib/mail/mail-actions"
import { useParams, useRouter } from "next/navigation"
import { MailActionDialogs } from "./MailActionDialogs"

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

  // The toolbar only shows on the mail list (not the message page), the dialogs everywhere
  if (params.message_id) return <MailActionDialogs />
  const show = checkedItems.length > 0

  return (
    <>
      <MailActionDialogs />
      {/* A zero-height anchor: the toolbar lies over the top of the list instead of pushing the (paged, fixed-height)
          list down, and slides in and out inside a clip of its own height. */}
      <div className="sticky top-12 z-40 h-0">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-12 overflow-hidden">
          <AnimatePresence initial={false}>
            {show && (
              <motion.div
                key="spot-toolbar"
                initial={{ y: "-100%", opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: "-100%", opacity: 0 }}
                transition={{ duration: 0.14, ease: [0.2, 0, 0, 1] }}
                className="pointer-events-auto flex items-center justify-between w-full bg-background/95 backdrop-blur-xl supports-[backdrop-filter]:bg-background/80 border-b border-border/40 text-foreground px-3 h-10 shadow-sm"
              >
        <div className="flex items-center gap-0.5">
          <Button variant="ghost" size="sm" className="h-7 text-xs rounded-lg gap-1.5" onClick={checkedItems.length === all_emails?.length ? handleUnselecteAll : handleSelectAll}>
            <Check className="w-3.5 h-3.5" />
            {checkedItems.length === all_emails?.length ? "Unselect" : "Select All"}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 text-xs rounded-lg gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                Report
                <ChevronDown className="w-3 h-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="rounded-lg">
              <DropdownMenuItem className="text-xs" onClick={() => handleImapEvents({ action: "report_spam", message_id: checkedItems })}>Report spam</DropdownMenuItem>
              <DropdownMenuItem className="text-xs" onClick={() => handleImapEvents({ action: "report_spam", message_id: checkedItems })}>Report phishing</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 text-xs rounded-lg gap-1.5">
                <Flag className="w-3.5 h-3.5" />
                Flag
                <ChevronDown className="w-3 h-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="rounded-lg">
              <DropdownMenuItem className="text-xs" onClick={() => handleImapEvents({ action: "importance", message_id: checkedItems })}>Flag as important</DropdownMenuItem>
              <DropdownMenuItem className="text-xs" onClick={() => handleImapEvents({ action: "flag", message_id: checkedItems })}>Flag for follow-up</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="ghost" size="sm" className="h-7 text-xs rounded-lg gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => handleImapEvents({ action: "delete", message_id: checkedItems })}>
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </Button>

          <Button variant="ghost" size="sm" className="h-7 text-xs rounded-lg gap-1.5" onClick={() => handleImapEvents({ action: "archive", message_id: checkedItems })}>
            <Archive className="w-3.5 h-3.5" />
            Archive
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 text-xs rounded-lg gap-1.5">
                <MoreHorizontal className="w-3.5 h-3.5" />
                More
                <ChevronDown className="w-3 h-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-44 rounded-lg">
              <DropdownMenuItem className="text-xs gap-2" onClick={() => handleImapEvents({ action: "mark_as_unread", message_id: checkedItems })}>
                <RefreshCw className="w-3.5 h-3.5" /> Mark as Unread
              </DropdownMenuItem>
              <DropdownMenuItem className="text-xs gap-2" onClick={() => handleImapEvents({ action: "mark_all_as_unread", message_id: checkedItems })}>
                <RefreshCw className="w-3.5 h-3.5" /> Mark All as Unread
              </DropdownMenuItem>
              <DropdownMenuItem className="text-xs gap-2" onClick={() => handleImapEvents({ action: "move", message_id: checkedItems })}>
                Move
              </DropdownMenuItem>
              <DropdownMenuItem className="text-xs gap-2" onClick={() => handleImapEvents({ action: "move_all", message_id: checkedItems })}>
                Move All
              </DropdownMenuItem>
              <DropdownMenuItem className="text-xs gap-2" onClick={() => handleImapEvents({ action: "snooze", message_id: checkedItems })}>
                <Clock className="w-3.5 h-3.5" /> Snooze…
              </DropdownMenuItem>
              <DropdownMenuItem className="text-xs gap-2 text-destructive" onClick={() => handleImapEvents({ action: "delete_all", message_id: checkedItems })}>
                Delete All
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <span className="text-[11px] text-muted-foreground tabular-nums font-medium">
          {lastCount.current} selected
        </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </>
  )
}
