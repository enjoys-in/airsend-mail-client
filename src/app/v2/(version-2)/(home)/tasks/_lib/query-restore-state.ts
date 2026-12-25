const restoredPending = new Set<string>();
let restoredAny = false;

export function markRestored(queryHash: string) {
  restoredPending.add(queryHash);
  restoredAny = true;
}

/** Data from the last visit was put in the query cache on this page (return visit). */
export function hasRestoredData() {
  return restoredAny;
}

export function forgetRestored(queryHash: string) {
  restoredPending.delete(queryHash);
}

export function isRestoredPending(queryHash: string) {
  return restoredPending.has(queryHash);
}
