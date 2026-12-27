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
              className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
              side={isMobile ? "bottom" : "right"}
              align="end"
              sideOffset={4}
            >
              <DropdownMenuLabel className="p-0 font-normal">
                <div
                  className="flex items-center gap-2 px-1 py-1.5 text-left text-sm cursor-pointer hover:bg-sidebar-accent hover:text-sidebar-accent-foreground rounded-md"
                  onClick={() => router.push("/v2/u/settings")}
                >
                  <Avatar className="h-8 w-8 rounded-lg">
                    {avatarSrc ? <AvatarImage src={avatarSrc} alt={resolvedName} className="object-cover" /> : null}
                    <AvatarFallback className="rounded-lg">{initials}</AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{resolvedName}</span>
                    <span className="truncate text-xs text-muted-foreground">{resolvedEmail}</span>
                    {canAccessWorkspace && (
                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className={`size-2 rounded-full ${presenceDot(status)}`} aria-hidden />
                        {presenceLabel(status)}
                      </span>
                    )}
                    {resolvedTenant && (
                      <span className="truncate text-[10px] text-muted-foreground/70">{resolvedTenant}</span>
                    )}
                  </div>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  disabled={uploadingAvatar}
                  onSelect={(e) => {
                    e.preventDefault()
                    fileInputRef.current?.click()
                  }}
                >
                  {uploadingAvatar ? (
                    <Loader2 className="mr-2 w-4 h-4 animate-spin" />
                  ) : (
                    <Camera className="mr-2 w-4 h-4" />
                  )}
                  {uploadingAvatar ? "Uploading photo..." : "Update photo"}
                </DropdownMenuItem>
                {avatarSrc && (
                  <DropdownMenuItem
                    disabled={uploadingAvatar}
                    onClick={handleRemoveAvatar}
                  >
                    <Trash2 className="mr-2 w-4 h-4" />
                    Remove photo
                  </DropdownMenuItem>
                )}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => router.push("/v2/u/settings")}>
                  <BadgeCheck className="mr-2 w-4 h-4" />
                  Account Settings
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push("/v2/u/settings")}>
                  <Settings className="mr-2 w-4 h-4" />
                  Preferences
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push("/v2/u/settings")}>
                  <Bell className="mr-2 w-4 h-4" />
                  Notifications
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleLogout()}>
                <LogOut className="mr-2 w-4 h-4" />
                Log out
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleLogout(true)} className="text-red-400 focus:text-red-400">
                <Trash2 className="mr-2 w-4 h-4" />
                Sign out and clear data on this device
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
    </>
  )
}
