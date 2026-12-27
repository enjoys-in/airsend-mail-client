"use client";
import * as React from "react";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import Link from "next/link";
import { AirsendLogo } from "@/components/shared/airsend-logo";

/** Logo at the top of the h-panel sidebar: the wordmark when open, the pinwheel icon when collapsed. */
export function SideBarToggleButton() {
  const { open } = useSidebar();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton asChild size="lg" className="h-12 px-2 hover:bg-transparent">
          <Link href="/h-panel" aria-label="AirSend admin home" className="group/logo flex items-center">
            <AirsendLogo size="sm" showWordmark={open} />
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
