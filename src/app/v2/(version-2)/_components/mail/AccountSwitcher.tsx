"use client"

import * as React from "react"
import { Building2, ChevronsUpDown, Check, Plus, Mail } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { FavIcon } from "@/components/logo-image"
import { useAppSelector, useAppDispatch } from "@/store/hooks"
import { setCurrAccount } from "@/store/slices/account"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { formatNameInParts, resolveAssetUrl } from "@/lib/utils"
import { useRouter } from "next/navigation"
import { useIsMobile } from "@/hooks/use-mobile"
import type { UserOrgSummary } from "@/lib/types/user.interface"

function resolveOrg(hasOrgs: unknown): UserOrgSummary | null {
  if (!hasOrgs || typeof hasOrgs !== "object") return null
  const org = hasOrgs as Partial<UserOrgSummary> & { logo_url?: string | null }
  if (!org.name && !org.id) return null
  return {
    id: Number(org.id ?? 0),
    name: String(org.name ?? ""),
    title: org.title ?? null,
    logo: org.logo ?? org.logo_url ?? null,
  }
}

export function AccountSwitcherV2() {
  const isMobile = useIsMobile()
  const dispatch = useAppDispatch()
  const router = useRouter()
  const currAccount = useAppSelector(state => state.accounts.currAccount)
  const accounts = useAppSelector(state => state.accounts.accounts)
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => { setMounted(true) }, [])

  const accountName = mounted ? (currAccount?.name ?? "") : ""
  const accountEmail = mounted ? (currAccount?.email ?? "") : ""
  const initials = mounted && accountName ? formatNameInParts(accountName) : ""
  const org = mounted ? resolveOrg(currAccount?.hasOrgs) : null
  // A logo whose file is gone (404) falls back to the user's avatar, then to the initials, instead of an empty tile.
  const [failedLogo, setFailedLogo] = React.useState<string | null>(null)
  const resolvedLogo = resolveAssetUrl(org?.logo)
  const orgLogoUrl = resolvedLogo && resolvedLogo !== failedLogo ? resolvedLogo : undefined
  const userAvatarUrl = mounted ? resolveAssetUrl(currAccount?.avatar_url) : undefined
  const triggerImageUrl = orgLogoUrl || userAvatarUrl
  const onLogoStatus = (status: string) => {
    if (status === "error" && resolvedLogo) setFailedLogo(resolvedLogo)
  }

  const handleAccountSwitch = (account: typeof accounts[number]) => {
    dispatch(setCurrAccount({
      mid: "",
      email: account.email,
      domain_name: account.domain,
      tenant_name: account.domain,
      name: account.name,
      role: "USER",
      avatar_url: null,
      hasOrgs: null,
    }))
  }

  return (
    <div className="w-full">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="flex w-full items-center gap-2 p-2 h-auto justify-start data-[state=open]:bg-accent data-[state=open]:text-accent-foreground"
          >
            <Avatar className="h-8 w-8 rounded-lg border border-border shrink-0">
              {triggerImageUrl ? (
                <AvatarImage
                  key={triggerImageUrl}
                  src={triggerImageUrl}
                  alt={org?.name || accountName}
                  className={orgLogoUrl ? "object-contain p-0.5" : "object-cover"}
                  onLoadingStatusChange={orgLogoUrl ? onLogoStatus : undefined}
                />
              ) : null}
              <AvatarFallback className="rounded-lg text-xs font-medium bg-primary/10 text-primary">
                {initials || <FavIcon w={20} />}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col min-w-0 flex-1 text-left">
              <span className="text-sm font-medium text-foreground truncate">
                {accountName}
              </span>
              <span className="text-xs text-muted-foreground truncate">
                {org?.name ? `${org.name} · ${accountEmail}` : accountEmail}
              </span>
            </div>
            <ChevronsUpDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
          align="start"
          side={isMobile ? "bottom" : "right"}
          sideOffset={4}
        >
          {org && (
            <>
              <div className="flex items-center gap-2.5 px-2 py-2">
                <Avatar className="h-7 w-7 rounded-md border border-border shrink-0">
                  {orgLogoUrl ? (
                    <AvatarImage src={orgLogoUrl} alt={org.name} className="object-contain p-0.5" onLoadingStatusChange={onLogoStatus} />
                  ) : null}
                  <AvatarFallback className="rounded-md text-[10px] font-medium bg-primary/10 text-primary">
                    <Building2 className="h-3.5 w-3.5" />
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="text-xs font-semibold truncate">{org.name}</span>
                  {org.title && (
                    <span className="text-[11px] text-muted-foreground truncate">{org.title}</span>
                  )}
                </div>
              </div>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuLabel className="text-xs text-muted-foreground">
            Accounts
          </DropdownMenuLabel>
          {accounts.length > 0 ? (
            accounts.map((account) => {
              const isActive = currAccount?.email === account.email
              const accInitials = account.name ? formatNameInParts(account.name) : (account.email || "?").charAt(0).toUpperCase()
              const itemImg = isActive ? userAvatarUrl : resolveAssetUrl((account as any).avatar_url)
              return (
                <DropdownMenuItem
                  key={account.email}
                  onClick={() => handleAccountSwitch(account)}
                  className="gap-2 p-2 cursor-pointer"
                >
                  <Avatar className="h-6 w-6 rounded-full border border-border/60 shrink-0">
                    {itemImg ? (
                      <AvatarImage
                        src={itemImg}
                        alt={account.name || account.email}
                        className="object-cover"
                      />
                    ) : null}
                    <AvatarFallback className="text-[10px] font-medium">
                      {accInitials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-sm font-medium truncate">{account.name}</span>
                    <span className="text-xs text-muted-foreground truncate">{account.email}</span>
                  </div>
                  {isActive && <Check className="ml-auto h-4 w-4 text-primary shrink-0" />}
                </DropdownMenuItem>
              )
            })
          ) : (
            <DropdownMenuItem disabled className="gap-2 p-2">
              {userAvatarUrl || initials ? (
                <Avatar className="h-6 w-6 rounded-full border border-border/60 shrink-0">
                  {userAvatarUrl ? (
                    <AvatarImage
                      src={userAvatarUrl}
                      alt={accountName}
                      className="object-cover"
                    />
                  ) : null}
                  <AvatarFallback className="text-[10px]">{initials}</AvatarFallback>
                </Avatar>
              ) : (
                <Mail className="h-4 w-4 text-muted-foreground" />
              )}
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-medium truncate">{accountName}</span>
                <span className="text-xs text-muted-foreground truncate">{accountEmail}</span>
              </div>
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="gap-2 p-2 cursor-pointer"
            onClick={() => router.push("/v2/u/settings")}
          >
            <div className="flex size-6 items-center justify-center rounded-md border bg-background">
              <Plus className="size-4" />
            </div>
            <div className="font-medium text-muted-foreground">Add Account</div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
