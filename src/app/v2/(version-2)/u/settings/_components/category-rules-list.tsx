"use client"

import { useEffect, useState } from "react"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { API } from "@/lib/api/handler"
import { CATEGORY_LABELS, readCategory } from "@/lib/mail/mail-categories"

type Rule = { sender: string; category: string }

/**
 * The mailbox's sender rules ("Always for this sender" in a mail's menu): mail from the sender always goes to that
 * category. Removing one leaves the mail already sorted where it is.
 */
export function CategoryRulesList() {
  const [rules, setRules] = useState<Rule[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    API.getCategoryRules()
      .then(({ data }) => !cancelled && setRules(data?.success && Array.isArray(data.result) ? data.result : []))
      .catch(() => !cancelled && setRules([]))
    return () => {
      cancelled = true
    }
  }, [])

  const remove = async (sender: string) => {
    setBusy(sender)
    try {
      const { data } = await API.deleteCategoryRule(sender)
      if (!data?.success) throw new Error(data?.message || "Could not remove the rule")
      setRules((list) => (list ?? []).filter((r) => r.sender !== sender))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove the rule")
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-2 py-2">
      <p className="px-1 text-xs text-muted-foreground">
        Sender rules: right-click a mail in the inbox, then Always for this sender. Mail from that address always goes to the
        category you pick.
      </p>
      {rules === null ? (
        <p className="px-1 text-xs text-muted-foreground">Loading…</p>
      ) : rules.length === 0 ? (
        <p className="px-1 text-xs text-muted-foreground/70">No sender rules yet.</p>
      ) : (
        <ul className="space-y-1.5">
          {rules.map((rule) => (
            <li key={rule.sender} className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/50 p-2">
              <span className="min-w-0 flex-1 truncate text-xs sm:text-sm">{rule.sender}</span>
              <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                {CATEGORY_LABELS[readCategory(rule.category)]}
              </span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-8 text-muted-foreground hover:text-destructive"
                disabled={busy === rule.sender}
                onClick={() => void remove(rule.sender)}
                aria-label={`Remove the rule for ${rule.sender}`}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
