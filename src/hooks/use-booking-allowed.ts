import { useFeatureAccess } from "@/hooks/use-feature-access"
import { useAppSelector } from "@/store/hooks"

/**
 * Whether booking pages are offered to this account: not to an organization member (or guest) whose organization
 * turned them off (h-panel › Directory; authz.toggles.booking). Owners and admins still see theirs.
 */
export function useBookingAllowed(): boolean {
    const { isRestrictedSettings } = useFeatureAccess()
    const bookingOff = useAppSelector((s) => s.accounts?.currAccount?.authz?.toggles?.booking === false)
    return !(isRestrictedSettings && bookingOff)
}
