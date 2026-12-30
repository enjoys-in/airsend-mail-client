"use client"
/**
 * Tabs above the inbox when the user shows categories as tabs (folders_settings.inbox_categories = "tabs"):
 * Primary · Promotions · Social · Updates, each with its unread count (GET /mail-categories). The list below shows
 * the selected one (ClientMailCard filters by the rows' category tags). The choice is kept per browser tab.
 */
import { useEffect, useState } from "react"
import { create } from "zustand"
import { Inbox, Info, Tag, Users } from "lucide-react"
import { cn } from "@/lib/utils"
import { API } from "@/lib/api/handler"
import { CATEGORY_LABELS, MAIL_CATEGORIES, readCategory, type MailCategory } from "@/lib/mail/mail-categories"

const STORAGE_KEY = "airsend:inbox-category"

const initialCategory = (): MailCategory => {
  if (typeof window === "undefined") return "primary"
  try {
    return readCategory(sessionStorage.getItem(STORAGE_KEY))
  } catch {
    return "primary"
  }
}

/** The tab on screen, kept for this browser tab (opening a mail and coming back keeps it). */
export const useInboxCategoryStore = create<{ category: MailCategory; setCategory: (c: MailCategory) => void }>()((set) => ({
  category: initialCategory(),
  setCategory: (category) => {
    try {
      sessionStorage.setItem(STORAGE_KEY, category)
    } catch { }
    set({ category })
  },
}))

const ICONS: Record<MailCategory, React.ElementType> = { primary: Inbox, promotions: Tag, social: Users, updates: Info }

type Counts = Record<MailCategory, { unread: number }>

export function CategoryTabs({ mailbox, refreshKey }: {
  /** The mailbox listed (own address or a shared one): its counts. */
  mailbox: string | null | undefined
  /** Changes when the list's read state changes: the counts are asked again (after a short pause). */
  refreshKey: string | number
}) {
  const category = useInboxCategoryStore((s) => s.category)
  const setCategory = useInboxCategoryStore((s) => s.setCategory)
  const [counts, setCounts] = useState<Counts | null>(null)

  useEffect(() => {
    if (!mailbox) return
    let cancelled = false
    const timer = setTimeout(() => {
      API.getMailCategoryCounts("inbox", mailbox)
        .then(({ data }) => {
          if (!cancelled && data?.success && data.result) setCounts(data.result)
        })
        .catch(() => { })
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [mailbox, refreshKey])

  return (
    <div role="tablist" aria-label="Inbox categories" className="flex shrink-0 items-stretch overflow-x-auto border-b border-border/40 px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {MAIL_CATEGORIES.map((c) => {
        const Icon = ICONS[c]
        const active = c === category
        const unread = counts?.[c]?.unread ?? 0
        return (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => setCategory(c)}
            className={cn(
              "relative flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-[13px] transition-colors",
              active ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            <span>{CATEGORY_LABELS[c]}</span>
            {unread > 0 && (
              <span className="rounded-full bg-primary/15 px-1.5 text-[10px] font-semibold tabular-nums text-primary">{unread}</span>
            )}
            {active && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" />}
          </button>
        )
      })}
    </div>
  )
}
