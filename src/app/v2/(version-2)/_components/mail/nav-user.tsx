"use client"

import React from "react"
import { useChatStore } from "@/app/v2/(version-2)/(home)/workspace/_lib/chat-store"
import { presenceDot, presenceLabel } from "@/app/v2/(version-2)/(home)/workspace/_lib/presence"
import { useFeatureAccess } from "@/hooks/use-feature-access"
import {
  BadgeCheck,
  Bell,
  Camera,
  ChevronsUpDown,
  Loader2,
  LogOut,
  Settings,
  Trash2,
} from "lucide-react"

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { updateCurrAccountAvatar } from "@/store/slices/account"
import { formatNameInParts, resolveAssetUrl } from "@/lib/utils"
import { toast } from "sonner"

import { useRouter } from "next/navigation"
import { UserLogout } from "@/components/server-actions/logout-user"
import { API } from "@/lib/api/handler"
import { airsendDB } from "@/db"
import { broadcastLogout, wipeDeviceDataWithin } from "@/lib/auth-sync"
import { uploadManager } from "@/lib/upload/queue"

// Menu rows at regular weight (the body is 600), with quiet icons and roomier spacing
const itemClass = "gap-2.5 rounded-md px-2 py-2 text-sm font-normal cursor-pointer"
const iconClass = "size-4 shrink-0 text-muted-foreground"

export function NavUserV2() {
  const { isMobile } = useSidebar()
  const router = useRouter()
  const dispatch = useAppDispatch()
  const currAccount = useAppSelector(state => state.accounts.currAccount)
  // The status others see: "In a call" during one, else the one chosen in Workspace
  const { canAccessWorkspace } = useFeatureAccess()
  const status = useChatStore((s) => s.effectiveStatus)
  const [mounted, setMounted] = React.useState(false)
  const [displayName, setDisplayName] = React.useState("")
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => { setMounted(true) }, [])

  // Fetch display_name from IndexDB settings when account changes
  React.useEffect(() => {
    if (!currAccount?.email) return
    airsendDB
      .getMultiNestedItem("settings", currAccount.email, [
        "settings.user.display_name",
      ])
      .then((res) => {
        const storedName =
          (res.value?.settings as any)?.user?.display_name || ""
        setDisplayName(storedName)
      })
      .catch(() => {})
  }, [currAccount?.email])

  const resolvedName = mounted
    ? displayName || currAccount?.name || ""
    : ""
  const resolvedEmail = mounted ? (currAccount?.email ?? "") : ""
  const resolvedTenant = mounted ? (currAccount?.tenant_name ?? "") : ""
  const initials = mounted && resolvedName
    ? formatNameInParts(resolvedName)
    : ""
  const avatarSrc = mounted ? resolveAssetUrl(currAccount?.avatar_url) : undefined

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !currAccount?.email) return

    if (file.size > 2 * 1024 * 1024) {
      toast.error("Profile picture must be under 2MB.")
      e.target.value = ""
      return
    }

    setUploadingAvatar(true)
    try {
      const { data } = await API.uploadUserAvatar(file)
      const nextUrl = data?.result?.avatar_url ?? null
      if (!data?.success || !nextUrl) {
        throw new Error(data?.message || "Failed to update profile picture")
      }
      dispatch(updateCurrAccountAvatar(nextUrl))
      useChatStore.getState().syncUserAvatar(currAccount.email, nextUrl)
      toast.success("Profile picture updated")
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to update profile picture")
    } finally {
      setUploadingAvatar(false)
      if (e.target) e.target.value = ""
    }
  }

  const handleRemoveAvatar = async () => {
    if (!currAccount?.email) return
    setUploadingAvatar(true)
    try {
      const { data } = await API.deleteUserAvatar()
      if (!data?.success) throw new Error(data?.message || "Failed to remove photo")
      dispatch(updateCurrAccountAvatar(null))
      useChatStore.getState().syncUserAvatar(currAccount.email, null)
      toast.success("Profile picture removed")
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to remove photo")
    } finally {
      setUploadingAvatar(false)
    }
  }

  /**
   * Sign out. The device keeps this account's data (it is all there on signing back in; other
   * accounts never see it). `clearDevice`: also delete everything stored on this device, for a
   * shared computer. A full page load leaves nothing of the account in memory.
   */
  const handleLogout = async (clearDevice = false) => {
    // Uploads still running: Continue in background (kept on this device, offered again after signing in) / Discard / Stay.
    const choice = await uploadManager.confirmLeave(clearDevice ? "clear" : "signout")
    if (choice === "stay") return
    if (choice === "discard" || clearDevice) await uploadManager.wipe()
    const { data } = await API.handleLogout()
    if (data.success) {
      await UserLogout()
      broadcastLogout("user", { wipe: clearDevice })
      if (clearDevice) await wipeDeviceDataWithin()
      window.location.replace("/v2")
    }
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={handleAvatarSelected}
      />
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size="lg"
                className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground md:h-8 md:p-0"
              >
                <span className="relative shrink-0" title={canAccessWorkspace ? presenceLabel(status) : undefined}>
                  <Avatar className="h-8 w-8 rounded-lg">
                    {avatarSrc ? <AvatarImage src={avatarSrc} alt={resolvedName} className="object-cover" /> : null}
                    <AvatarFallback className="rounded-lg">{initials}</AvatarFallback>
                  </Avatar>
                  {canAccessWorkspace && (
                    <span className={`absolute bottom-0 right-0 size-2.5 rounded-full ring-2 ring-sidebar ${presenceDot(status)}`}>
                      <span className="sr-only">{presenceLabel(status)}</span>
                    </span>
                  )}
                </span>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">{resolvedName}</span>
                  <span className="truncate text-xs text-muted-foreground">{resolvedEmail}</span>
                </div>
                <ChevronsUpDown className="ml-auto size-4" />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-[--radix-dropdown-menu-trigger-width] min-w-64 max-w-72 rounded-xl p-1.5 font-normal shadow-lg"
              side={isMobile ? "bottom" : "right"}
              align="end"
              sideOffset={6}
            >
              <DropdownMenuLabel className="p-0 font-normal">
                <button
                  type="button"
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-accent/60"
                  onClick={() => router.push("/v2/u/settings")}
                >
                  <span className="relative shrink-0">
                    <Avatar className="size-10 rounded-full">
                      {avatarSrc ? <AvatarImage src={avatarSrc} alt={resolvedName} className="object-cover" /> : null}
                      <AvatarFallback className="rounded-full text-sm font-normal">{initials}</AvatarFallback>
                    </Avatar>
                    {canAccessWorkspace && (
                      <span
                        className={`absolute bottom-0 right-0 size-3 rounded-full ring-2 ring-popover ${presenceDot(status)}`}
                        aria-hidden
                      />
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-sm font-medium leading-5 text-foreground">{resolvedName}</span>
                    <span className="truncate text-xs leading-4 text-muted-foreground">{resolvedEmail}</span>
                    {(canAccessWorkspace || resolvedTenant) && (
                      <span className="flex min-w-0 items-center gap-1.5 pt-0.5 text-[11px] leading-4 text-muted-foreground/80">
                        {canAccessWorkspace && <span className="shrink-0">{presenceLabel(status)}</span>}
                        {canAccessWorkspace && resolvedTenant && <span aria-hidden>·</span>}
                        {resolvedTenant && <span className="truncate">{resolvedTenant}</span>}
                      </span>
                    )}
                  </span>
                </button>
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="mx-0 my-1.5" />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  className={itemClass}
                  disabled={uploadingAvatar}
                  onSelect={(e) => {
                    e.preventDefault()
                    fileInputRef.current?.click()
                  }}
                >
                  {uploadingAvatar ? (
                    <Loader2 className={`${iconClass} animate-spin`} />
                  ) : (
                    <Camera className={iconClass} />
                  )}
                  {uploadingAvatar ? "Uploading photo..." : "Update photo"}
                </DropdownMenuItem>
                {avatarSrc && (
                  <DropdownMenuItem
                    className={itemClass}
                    disabled={uploadingAvatar}
                    onClick={handleRemoveAvatar}
                  >
                    <Trash2 className={iconClass} />
                    Remove photo
                  </DropdownMenuItem>
                )}
              </DropdownMenuGroup>
              <DropdownMenuSeparator className="mx-0 my-1.5" />
              <DropdownMenuGroup>
                <DropdownMenuItem className={itemClass} onClick={() => router.push("/v2/u/settings")}>
                  <BadgeCheck className={iconClass} />
                  Account settings
                </DropdownMenuItem>
                <DropdownMenuItem className={itemClass} onClick={() => router.push("/v2/u/settings")}>
                  <Settings className={iconClass} />
                  Preferences
                </DropdownMenuItem>
                <DropdownMenuItem className={itemClass} onClick={() => router.push("/v2/u/settings")}>
                  <Bell className={iconClass} />
                  Notifications
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator className="mx-0 my-1.5" />
              <DropdownMenuGroup>
                <DropdownMenuItem className={itemClass} onClick={() => handleLogout()}>
                  <LogOut className={iconClass} />
                  Log out
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={`${itemClass} text-red-500 focus:bg-red-500/10 focus:text-red-500 dark:text-red-400 dark:focus:text-red-400`}
                  onClick={() => handleLogout(true)}
                >
                  <Trash2 className="size-4 shrink-0" />
                  <span className="leading-snug">Sign out and clear data on this device</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
    </>
  )
}
