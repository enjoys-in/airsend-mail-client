import { useLocation } from "../_lib/navigation";
import type * as React from "react";
import { useEffect } from "react";

import {
  HostedSidebar,
  useHostedSidebarSlot,
} from "./common/hosted-sidebar";
import { NavMain } from "./nav-main";
import { NavProjects } from "./nav-projects";
import { NavSecondary } from "./nav-secondary";
import { ThemeToggleDropdown } from "./theme-toggle-dropdown";
import { TrialCard } from "./trial-card";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  useSidebar,
} from "./ui/sidebar";
import { VersionDisplay } from "./version-display";
import { WorkspaceSwitcher } from "./workspace-switcher";

function SidebarSections() {
  return (
    <>
      <SidebarHeader className="pt-1 pb-1.5">
        <WorkspaceSwitcher />
      </SidebarHeader>
      <SidebarContent className="overflow-hidden gap-1 py-1">
        <NavMain />
        <NavProjects />
      </SidebarContent>
      <SidebarFooter>
        <NavSecondary />
        <TrialCard />
        <div className="flex items-center justify-between">
          <VersionDisplay />
          <ThemeToggleDropdown />
        </div>
      </SidebarFooter>
    </>
  );
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { setOpenMobile } = useSidebar();
  const pathname = useLocation({ select: (location) => location.pathname });
  const hostSlot = useHostedSidebarSlot();

  // Navigation that doesn't start from a sidebar link (creating a project,
  // the command palette) must still dismiss the mobile drawer.
  useEffect(() => {
    if (pathname) setOpenMobile(false);
  }, [pathname, setOpenMobile]);

  // Desktop, inside the AirSend shell: the sections live in the AirSend sidebar's panel.
  if (hostSlot) {
    return (
      <HostedSidebar slot={hostSlot}>
        <SidebarSections />
      </HostedSidebar>
    );
  }

  // Mobile drawer, or no AirSend panel to render into: Kaneo's own sidebar.
  return (
    <Sidebar
      collapsible="offcanvas"
      variant="inset"
      className="border-none"
      {...props}
    >
      <SidebarSections />
    </Sidebar>
  );
}
