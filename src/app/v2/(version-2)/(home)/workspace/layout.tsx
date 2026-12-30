"use client";

import React, { Suspense } from "react";
import { usePathname } from "next/navigation";
import ThreadPanel from "./_components/ThreadPanel";
import SidePanel from "./_components/SidePanel";
import WorkspaceInit from "./_components/WorkspaceInit";
import ConfirmHost from "./_components/ConfirmHost";
import WorkspaceErrorBoundary from "./_components/WorkspaceErrorBoundary";
import { WorkspaceHomeSkeleton } from "./_components/WorkspaceSkeletons";
import { MobileBottomActions } from "./_components/MobileBottomActions";
import { useChatStore } from "./_lib/chat-store";
import { useAppSelector } from "@/store/hooks";
import { Boxes, Loader2 } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/useMediaQuery";

const WorkspaceLayout = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();
  const { sidePanelView, activeThreadMessageId, setSidePanelView, closeThread } = useChatStore();
  // From lg the thread and side panels sit beside the messages; below, they open in a sheet
  const isLg = useMediaQuery("(min-width: 1024px)");
  const workspace = useAppSelector((s) => s.accounts?.currAccount?.workspace);
  const loading = useAppSelector((s) => s.accounts?.loading);
  const currAccount = useAppSelector((s) => s.accounts?.currAccount);

  const showThread = sidePanelView === "thread" && activeThreadMessageId;
  const showSidePanel = sidePanelView && sidePanelView !== "thread";

  // Check if current view is a full-screen live video call room
  const isLiveCallRoom =
    pathname.startsWith("/v2/workspace/calls/") && pathname !== "/v2/workspace/calls/";

  // Wait for initial profile load before deciding
  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100svh-3.5rem)]">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // If user account is specifically confirmed to not have a workspace
  if (currAccount && !currAccount.workspace) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100svh-3.5rem)] gap-3 text-muted-foreground">
        <Boxes className="h-10 w-10" />
        <p className="text-lg font-medium">Workspace not available</p>
        <p className="text-sm">Your account does not have an active workspace. Contact your domain admin to enable it.</p>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100svh-3.5rem)] md:h-[calc(100svh-3rem)] overflow-hidden">
      {/* Workspace data initializer & WebSocket connection */}
      <WorkspaceInit />
      {/* Shared confirmation dialog (moderation, deletes) */}
      <ConfirmHost />

      {/* Main content column */}
      <main className="flex flex-1 flex-col min-h-0 overflow-hidden">
        {/* Route content with Error Boundary and Suspense Skeleton */}
        <WorkspaceErrorBoundary fallbackTitle="Workspace Section Unavailable">
          <Suspense fallback={<WorkspaceHomeSkeleton />}>
            <div className="flex flex-1 flex-col min-h-0 overflow-hidden">
              {children}
            </div>
          </Suspense>
        </WorkspaceErrorBoundary>

        {/* Mobile bottom quick actions (chat screens only: on calls, the phone page etc. they don't apply) */}
        {/^\/v2\/workspace\/(c|dm)\//.test(pathname) && <MobileBottomActions />}
      </main>

      {/* Right panels (thread or side panel): beside the messages from lg (a w-80 panel next to the sidebar left a
          tablet ~130px for messages) */}
      {!isLiveCallRoom && (
        <div className="hidden lg:contents">
          {showThread && <ThreadPanel />}
          {showSidePanel && <SidePanel />}
        </div>
      )}

      {/* Below lg: the same panels in a sheet, opened by the header buttons, "Reply in thread" or the bottom bar */}
      {!isLiveCallRoom && !isLg && (
        <Sheet
          open={!!sidePanelView}
          onOpenChange={(open) => {
            if (open) return;
            if (sidePanelView === "thread") closeThread();
            setSidePanelView(null);
          }}
        >
          <SheetContent side="right" className="flex w-full flex-col p-0 sm:max-w-sm [&>button]:z-10">
            <SheetTitle className="sr-only">{sidePanelView === "thread" ? "Thread" : "Details"}</SheetTitle>
            {sidePanelView === "thread" ? (
              activeThreadMessageId ? (
                <ThreadPanel />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No thread selected
                </div>
              )
            ) : (
              <SidePanel />
            )}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
};

export default WorkspaceLayout;
