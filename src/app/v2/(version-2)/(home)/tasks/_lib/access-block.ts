import { useSyncExternalStore } from "react";

// Whether the Tasks pages may be shown right now. The Tasks layout reads it:
// - `open`: the pages (stored or fresh) are shown;
// - `checking`: access changed (`@@AUTHZ_UPDATED`): a blocking overlay hides the pages and their popups until the
//   session, the app access and the workspace role are verified again;
// - `denied`: Tasks access was removed: the access screen replaces the pages and the stored data is dropped.
export type AccessBlock = "open" | "checking" | "denied";

let state: AccessBlock = "open";
const listeners = new Set<() => void>();

export function getAccessBlock(): AccessBlock {
  return state;
}

export function setAccessBlock(next: AccessBlock): void {
  if (state === next) return;
  // Denied stays denied for this page: only a new visit (a new profile) opens Tasks again.
  if (state === "denied" && next !== "denied") return;
  state = next;
  for (const listener of listeners) listener();
}

/** Tasks left the page (or a test): start open next time. */
export function resetAccessBlock(): void {
  state = "open";
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAccessBlock(): AccessBlock {
  return useSyncExternalStore(subscribe, getAccessBlock, () => "open");
}
