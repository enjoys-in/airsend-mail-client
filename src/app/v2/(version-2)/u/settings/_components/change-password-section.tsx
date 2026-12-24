"use client"

import { useState } from "react"
import { KeyRound } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { API } from "@/lib/api/handler"
import { SettingsSection } from "./shared"

const MIN_LENGTH = 8

/** Change the account password (current password required). */
export function ChangePasswordSection() {
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [confirm, setConfirm] = useState("")
  const [saving, setSaving] = useState(false)

  const error =
    next && next.length < MIN_LENGTH ? `At least ${MIN_LENGTH} characters` :
    confirm && next !== confirm ? "The passwords do not match" :
    next && current && next === current ? "Choose a password different from the current one" : null
  const ready = Boolean(current && next && confirm && !error)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ready || saving) return
    setSaving(true)
    try {
      const { data } = await API.changeSelfPassword({ current_password: current, new_password: next })
      if (!data?.success) throw new Error(data?.message || "Could not change the password")
      setCurrent("")
      setNext("")
      setConfirm("")
      toast.success("Password changed")
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Could not change the password")
    } finally {
      setSaving(false)
    }
  }

  return (
    <SettingsSection
      title="Password"
      description="Change the password you sign in with."
      icon={<KeyRound className="size-4" />}
    >
      <form onSubmit={submit} className="space-y-3 pt-1 max-w-md">
        <div className="space-y-1.5">
          <Label htmlFor="current-password" className="text-xs sm:text-sm">Current password</Label>
          <Input id="current-password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-password" className="text-xs sm:text-sm">New password</Label>
          <Input id="new-password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm-password" className="text-xs sm:text-sm">Confirm new password</Label>
          <Input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {error && <p className="text-destructive text-xs">{error}</p>}
        <Button type="submit" size="sm" className="rounded-xl" disabled={!ready || saving}>
          {saving ? "Changing…" : "Change password"}
        </Button>
      </form>
    </SettingsSection>
  )
}
