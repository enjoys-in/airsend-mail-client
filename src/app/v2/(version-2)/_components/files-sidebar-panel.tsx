"use client";

import { HostedAppSidebar } from "./hosted-app-sidebar";
import {
  setFilesSidebarSlot,
  useFilesSidebarReady,
} from "../(home)/files/_lib/sidebar-slot";

/** Secondary panel for /v2/files: the Files sidebar renders into it (see hosted-app-sidebar.tsx). It uses the app's own
 * stylesheet, so the slot needs no scoping class. */
export function FilesSidebarPanel() {
  return (
    <HostedAppSidebar
      rootClass=""
      setSlot={setFilesSidebarSlot}
      useReady={useFilesSidebarReady}
    />
  );
}

export default FilesSidebarPanel;
