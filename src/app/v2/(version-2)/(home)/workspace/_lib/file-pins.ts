// ============================================================================
// Pinned team files — the signed-in user's pins, kept in the files service by
// files-service file id. Loaded once; toggles are optimistic and revert on error.
// ============================================================================

import { create } from "zustand";
import { toast } from "sonner";
import { FilesApiError, filesErrorMessage, listPinnedFileIds, setFilePinned } from "./files-api";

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
    loading ??= listPinnedFileIds()
      .then((ids) => {
        retryAfter = 0;
        set({ pinned: Object.fromEntries(ids.map((id) => [id, true as const])), loaded: true });
      })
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
    const apply = (pin: boolean) =>
      set((s) => ({ pinned: pin ? { ...s.pinned, [fileId]: true } : without(s.pinned, fileId) }));
    apply(!wasPinned);
    try {
      await setFilePinned(fileId, !wasPinned);
    } catch (err) {
      apply(wasPinned);
      toast.error(filesErrorMessage(err, wasPinned ? "Could not unpin the file" : "Could not pin the file"));
    }
  },
}));
