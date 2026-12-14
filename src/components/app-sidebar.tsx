"use client"

import * as React from "react"
import { NavMain } from "@/components/nav-main"
import { NavProjects } from "@/components/nav-projects"
import { NavUser } from "@/components/nav-user"
import { SideBarToggleButton } from "@/components/team-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"
import { MenuList, SUPER_ADMIN_EMAIL } from "@/lib/data"
import { useAppSelector } from "@/store/hooks"

export function HPanelAppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const adminEmail = useAppSelector((state) => state.admin.user?.email)
  const isSuperAdmin = adminEmail?.trim().toLowerCase() === SUPER_ADMIN_EMAIL
  const navItems = React.useMemo(
    () => MenuList.navMain.filter((item) => !item.superAdminOnly || isSuperAdmin),
    [isSuperAdmin],
  )

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="border-b border-border/70 px-2 py-0">
        <SideBarToggleButton />
      </SidebarHeader>
      <SidebarContent className="gap-2 py-1">
        <NavMain items={navItems} />
        <NavProjects projects={MenuList.projects} />
      </SidebarContent>
      <SidebarFooter className="border-t border-border/70 p-2">
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
