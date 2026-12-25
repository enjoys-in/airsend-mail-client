import { useQueryClient } from "@tanstack/react-query";
import { usePrefetch } from "@tasks/_lib/navigation";
import { type PointerEvent, useEffect, useRef } from "react";
import { prefetchBoard } from "@tasks/_hooks/queries/task/prefetch-board";

const HOVER_DELAY_MS = 120;

export function useBoardHoverPrefetch(workspaceId: string) {
  const queryClient = useQueryClient();
  const prefetch = usePrefetch();
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (projectId: string) => ({
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !workspaceId) return;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        prefetch({
          to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
          params: { workspaceId, projectId },
        });
        void prefetchBoard(queryClient, projectId);
      }, HOVER_DELAY_MS);
    },
    onPointerLeave: () => window.clearTimeout(timer.current),
  });
}
