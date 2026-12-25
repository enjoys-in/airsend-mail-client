"use client";

import { useSyncExternalStore } from "react";
import { uploadManager, type UploadSnapshot } from "./manager";

const EMPTY: UploadSnapshot = { uploads: [], active: 0, restore: null, leave: null };

/** The upload queue, for the panel and dialogs. */
export function useUploads(): UploadSnapshot {
  return useSyncExternalStore(uploadManager.subscribe, uploadManager.getSnapshot, () => EMPTY);
}
