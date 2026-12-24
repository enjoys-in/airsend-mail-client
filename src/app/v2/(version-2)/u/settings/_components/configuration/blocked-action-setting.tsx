"use client"

import { useState } from "react"
import { toast } from "sonner"

import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { saveBlockedAction, useBlockedAction, type BlockedAction } from "@/lib/mail/blocked-action"

/** "When a blocked sender emails you": move to spam quietly (default) or reject with a bounce. */
export function BlockedActionSetting({ accountEmail }: { accountEmail?: string }) {
  const action = useBlockedAction()
  const [saving, setSaving] = useState(false)

  const change = async (next: string) => {
    if (!accountEmail || (next !== "spam" && next !== "bounce") || next === action) return
    setSaving(true)
    try {
      await saveBlockedAction(accountEmail, next as BlockedAction)
      toast.success("Saved")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the setting")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:justify-between">
      <Label className="text-xs sm:text-sm font-normal text-muted-foreground">When a blocked sender emails you</Label>
      <Select value={action} onValueChange={(v) => void change(v)} disabled={saving || !accountEmail}>
        <SelectTrigger className="h-9 w-full sm:w-56 rounded-xl text-xs sm:text-sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="spam">Move to Spam (default)</SelectItem>
          <SelectItem value="bounce">Reject with a bounce</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )
}
