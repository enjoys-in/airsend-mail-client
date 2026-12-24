"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useCachedQuery } from "@/hooks/use-cached-query"
import { allowedSendersApi, allowedSendersKey } from "@/lib/api/allowed-senders"

const emailOrDomainRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$|^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/

/** An address, a domain, or "@domain" */
const isAllowableSender = (value: string) => emailOrDomainRegex.test(value.replace(/^@/, ""))

/** Allowed senders (Settings → Email Config → Blocking): read and changed through the API, like blocked senders. */
export function AllowedSendersCard({ accountEmail }: { accountEmail?: string }) {
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState<string | null>(null)
  // Shown at once from the shared cache, refreshed from the API in the background; add/remove write the server's answer.
  const query = useCachedQuery(accountEmail ? allowedSendersKey(accountEmail) : null, allowedSendersApi.fetcher, {
    revalidateOnFocus: false,
  })
  const entries = query.data ?? null
  const loadError =
    query.error && entries === null
      ? query.error instanceof Error
        ? query.error.message
        : "Could not load the allowed senders"
      : ""

  const add = async () => {
    const entry = draft.trim()
    if (!entry || !isAllowableSender(entry)) return
    setBusy(entry)
    try {
      void query.mutate(await allowedSendersApi.add([entry]))
      setDraft("")
      toast.success(`Allowed ${entry}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not allow that sender")
    } finally {
      setBusy(null)
    }
  }

  const remove = async (entry: string) => {
    setBusy(entry)
    try {
      void query.mutate(await allowedSendersApi.remove(entry))
      toast.success(`Removed ${entry}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove that sender")
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="rounded-2xl border-border/70 bg-card/70 shadow-xs">
      <CardHeader className="pb-3">
        <CardTitle className="text-base sm:text-lg">Allowed Senders</CardTitle>
        <CardDescription className="text-xs sm:text-sm">
          Authenticated mail from these addresses or domains always goes to your inbox, never to spam. Your mail rules
          still apply.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            placeholder="e.g. friend@domain.com or @company.com"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), void add())}
            className="h-9 text-xs sm:text-sm bg-background flex-1 rounded-xl"
          />
          <Button
            type="button"
            size="sm"
            onClick={() => void add()}
            disabled={!!busy || !draft.trim() || !isAllowableSender(draft.trim())}
            className="h-9 rounded-xl text-xs gap-1"
          >
            <Plus className="size-3.5" /> Allow Sender
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          {entries?.map((entry) => (
            <Badge
              key={entry}
              variant="secondary"
              className="px-2.5 py-1 text-xs font-mono rounded-lg flex items-center gap-1.5 bg-muted/80 border border-border/60"
            >
              <span>{entry}</span>
              <button
                type="button"
                disabled={busy === entry}
                onClick={() => void remove(entry)}
                className="font-sans text-[11px] text-muted-foreground hover:text-destructive transition-colors px-1 rounded disabled:opacity-50"
                aria-label={`Remove ${entry}`}
              >
                Remove
              </button>
            </Badge>
          ))}
          {loadError && <p className="text-xs text-destructive py-2">{loadError}</p>}
          {!loadError && entries === null && <p className="text-xs text-muted-foreground py-2">Loading…</p>}
          {entries?.length === 0 && <p className="text-xs text-muted-foreground py-2">No allowed senders yet.</p>}
        </div>
      </CardContent>
    </Card>
  )
}
