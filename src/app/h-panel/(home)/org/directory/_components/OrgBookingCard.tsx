"use client"

import * as React from "react"
import { CalendarClock, Loader2 } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { Section } from "@/components/h-panel/kit"
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"

/**
 * Booking pages for the whole organization (the "booking" org toggle; on unless turned off). Off: no member's
 * public "book a time with me" page opens, and no one can book through it (cal-dev asks airsend-api).
 */
export function OrgBookingCard({ orgId, orgName }: { orgId: string; orgName?: string }) {
    const { toast } = useToast()
    const [enabled, setEnabled] = React.useState<boolean | null>(null)
    const [saving, setSaving] = React.useState(false)

    React.useEffect(() => {
        if (!orgId) return
        let alive = true
        setEnabled(null)
        API.adminGetOrgApps(orgId)
            .then(({ data }) => alive && setEnabled(data?.result?.apps?.booking !== false))
            .catch(() => alive && setEnabled(true))
        return () => {
            alive = false
        }
    }, [orgId])

    const change = async (value: boolean) => {
        setSaving(true)
        try {
            const { data } = await API.adminUpdateOrgApps(orgId, { booking: value })
            if (!data?.success) throw new Error(data?.message || "Could not update booking pages")
            setEnabled(data.result?.apps?.booking !== false)
            toast({ title: value ? "Booking pages turned on" : "Booking pages turned off", description: orgName })
        } catch (error: any) {
            toast({ title: "Could not update booking pages", description: error?.response?.data?.message || error?.message, variant: "destructive" })
        } finally {
            setSaving(false)
        }
    }

    return (
        <Section
            title={<span className="flex items-center gap-2"><CalendarClock className="h-4 w-4" /> Booking pages</span>}
            description={`Members of ${orgName || "this organization"} can share a link where others book time with them.`}
        >
            <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-medium">Allow booking pages</p>
                    <p className="text-xs text-muted-foreground">Off: members&apos; booking links stop working and no one can book through them.</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                    <Switch checked={!!enabled} disabled={enabled === null || saving} onCheckedChange={(v) => void change(v)} aria-label="Allow booking pages" />
                </div>
            </div>
        </Section>
    )
}
