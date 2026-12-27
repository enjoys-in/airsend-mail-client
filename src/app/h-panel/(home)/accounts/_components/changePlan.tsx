"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/use-toast"
import { MailboxPlanFields, mailboxPlanState, readMailboxPlan } from "@/components/h-panel/mailbox-plan"
import { useAdminPlan } from "@/components/h-panel/use-plan"
import { API } from "@/lib/api/handler"
import type { FetchAllUsersRootObject } from "./types"

/** Another plan, or custom settings, for an existing user. */
export function ChangePlanForm({ user, onDone }: { user: FetchAllUsersRootObject; onDone: () => void }) {
    const { toast } = useToast()
    const plan = useAdminPlan()
    const [state, setState] = useState(() => mailboxPlanState(user.plan ?? "", user.plan_overrides))
    const [saving, setSaving] = useState(false)

    const save = async () => {
        if (!plan) return
        setSaving(true)
        try {
            const { data } = await API.handleChangeUserPlan(user.email, readMailboxPlan(plan, state))
            if (!data.success) throw new Error(data.message)
            toast({ title: data.message })
            onDone()
        } catch (error) {
            toast({ title: "Error", description: error instanceof Error ? error.message : "Something went wrong", variant: "destructive" })
        } finally {
            setSaving(false)
        }
    }

    if (!plan) return <div className="flex h-40 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
    return (
        <div className="space-y-5">
            <MailboxPlanFields plan={plan} state={state} onChange={setState} />
            <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
                <Button type="button" className="gap-2" onClick={save} disabled={saving}>
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save plan
                </Button>
            </div>
        </div>
    )
}
