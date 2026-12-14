import { useUserConfigStore } from "@/store/settings/user-config"
import { useAppSelector } from "@/store/hooks"
import { hasAccess } from "@/lib/workspace-utils"

/* ------------------------------------------------------------------ */
/*  useFeatureAccess — combines Zustand config + Redux profile         */
/*  Use in components to conditionally show/hide features             */
/* ------------------------------------------------------------------ */

export function useFeatureAccess() {
    const isLoaded = useUserConfigStore((s) => s.isLoaded)
    const canAccessCalendar = useUserConfigStore((s) => s.canAccessCalendar)
    const canAccessSettings = useUserConfigStore((s) => s.canAccessSettings)
    const isUnderOrg = useUserConfigStore((s) => s.isUnderOrg)
    const orgId = useUserConfigStore((s) => s.orgId)
    const orgName = useUserConfigStore((s) => s.orgName)
    const domainName = useUserConfigStore((s) => s.domainName)

    // Workspace access from the Redux profile (`/me`): a feature is available only when the profile carries a
    // scope for it. No scopes, no icon, no page.
    const account = useAppSelector((s) => s.accounts?.currAccount)
    const workspace = account?.workspace
    const apps = account?.authz?.apps
    const profileReady = !!account

    const isGuest = account?.account_origin === "guest"
    const isOrgAdmin = ["owner", "admin"].includes(String(account?.org_role ?? "").toLowerCase())
    const isRestrictedSettings = isGuest || (isUnderOrg && !isOrgAdmin)

    const canAccessMail = apps?.mail ? apps.mail.enabled : true
    const resolvedCalendar = apps?.calendar ? apps.calendar.enabled : canAccessCalendar
    const canAccessWorkspace = apps?.workspace ? apps.workspace.enabled : hasAccess(workspace, "workspace")
    const canAccessTasks = apps?.tasks ? apps.tasks.enabled : hasAccess(workspace, "tasks")
    const canAccessFiles = apps?.files ? apps.files.enabled : hasAccess(workspace, "files")
    const canAccessMeet = apps?.meet ? apps.meet.enabled : canAccessWorkspace

    return {
        isLoaded,
        canAccessMail,
        canAccessCalendar: resolvedCalendar,
        canAccessWorkspace,
        canAccessTasks,
        canAccessFiles,
        canAccessMeet,
        /** The profile has been fetched, so the scope flags above are final. */
        profileReady,
        /** Navigation icons can render once server `/me` profile or user-config settings have loaded. */
        navReady: profileReady || isLoaded,
        canAccessSettings,
        isUnderOrg,
        isGuest,
        isOrgAdmin,
        isRestrictedSettings,
        orgId,
        orgName,
        domainName,
    }
}
