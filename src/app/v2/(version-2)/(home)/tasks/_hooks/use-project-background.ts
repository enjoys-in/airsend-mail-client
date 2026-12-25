import { useMemo } from "react";
import { getApiUrl } from "../_fetchers/get-api-url";
import { useUserPreferencesStore } from "../_store/user-preferences";

export type UseProjectBackground = {
  backgroundVersion?: string | null;
  projectId?: string;
  viewMode?: "list" | "board";
};

export function useProjectBackground({
  backgroundVersion,
  viewMode,
  projectId,
}: UseProjectBackground): string | null {
  const { showProjectBackgrounds } = useUserPreferencesStore();
  const shouldShowBackground =
    showProjectBackgrounds &&
    backgroundVersion &&
    viewMode === "board" &&
    projectId;

  const backgroundUrl = useMemo(() => {
    if (!shouldShowBackground) return null;
    return getApiUrl(
      `project/${projectId}/background?v=${encodeURIComponent(backgroundVersion)}`,
    );
  }, [shouldShowBackground, backgroundVersion, projectId]);

  return backgroundUrl;
}
