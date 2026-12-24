// ============================================================================
// Pinned team files — the signed-in user's pins, kept in the files service by
// files-service file id. The stored copy shows at once (ws-cached) and is
// re-checked in the background; toggles are optimistic and revert on error.
// ============================================================================

import { create } from "zustand";
import { toast } from "sonner";
import { FilesApiError, filesErrorMessage, listPinnedFileIds, setFilePinned } from "./files-api";
import { useChatStore } from "./chat-store";
import { cachedValue, patchCachedRead } from "./ws-cached";

const me = () => useChatStore.getState().currentUserId;
const asMap = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, true as const])) as Record<string, true>;

interface FilePinsState {
  /** files-service file id -> pinned */
  pinned: Record<string, true>;
  loaded: boolean;
  load: (force?: boolean) => Promise<void>;
  toggle: (fileId: string) => Promise<void>;
}

let loading: Promise<void> | null = null;
const PINS_ERROR_COOLDOWN_MS = 5 * 60 * 1000;
let retryAfter = 0;

function without(map: Record<string, true>, id: string): Record<string, true> {
  const next = { ...map };
  delete next[id];
  return next;
}

export const useFilePins = create<FilePinsState>()((set, get) => ({
  pinned: {},
  loaded: false,

  load: (force) => {
    if (Date.now() < retryAfter) return Promise.resolve();
    if (get().loaded && !force) return Promise.resolve();
    const apply = (ids: string[]) => {
      retryAfter = 0;
      set({ pinned: asMap(ids), loaded: true });
    };
    loading ??= cachedValue(me(), "file-pins", undefined, listPinnedFileIds, (ids) => ids, apply, { force })
      .then(() => undefined)
      .catch((err) => {
        // Back off on 5xx from the files backend so periodic refreshes do not keep triggering 500s
        if (err instanceof FilesApiError && err.status >= 500) {
          retryAfter = Date.now() + PINS_ERROR_COOLDOWN_MS;
          set({ loaded: true });
        }
        console.warn("[Files] Could not load pins:", err);
      })
      .finally(() => {
        loading = null;
      });
    return loading;
  },

  toggle: async (fileId) => {
    const wasPinned = !!get().pinned[fileId];
    const apply = (pin: boolean) => {
      set((s) => ({ pinned: pin ? { ...s.pinned, [fileId]: true } : without(s.pinned, fileId) }));
      patchCachedRead<string[]>(me(), "file-pins", undefined, (ids) =>
        pin ? [...ids.filter((id) => id !== fileId), fileId] : ids.filter((id) => id !== fileId),
      );
    };
    apply(!wasPinned);
    try {
      await setFilePinned(fileId, !wasPinned);
    } catch (err) {
      apply(wasPinned);
      toast.error(filesErrorMessage(err, wasPinned ? "Could not unpin the file" : "Could not pin the file"));
    }
  },
}));
