"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { eventBus } from "@/lib/event-bus";
import { CustomEventKey } from "@/hooks/use-custom-event";
import { accountScope, cacheKey, cachedFetch, updateCached } from "@/lib/cache";
import { fetchAssignedTasksResult, tasksApi, type AssignedTasksResult } from "./tasks-api";
import type { TaskItem, TaskStatus } from "./tasks-types";
export type { TaskItem, TaskStatus };

// ==========================================================================
// My Tasks — single source of truth for "tasks assigned to me".
//
// Anything that shows the user's tasks (badges, workspace hub, side panel,
// /v2/workspace/tasks) reads from this store. To make it reload, call
// `refreshMyTasks()` from anywhere, or emit on the event bus directly:
//
//   eventBus.emit(CustomEventKey.RefreshMyTasks)
//
// Data comes only from the /task/assigned endpoint. The tasks API's offline
// fallback (locally stored / seeded tasks) is NOT used, since those aren't
// necessarily assigned to the current user. The last answer is kept in the
// shared cache (per account): it shows at once while the list is re-checked.
// ==========================================================================

/** A cached answer: the list, or that this user has no Tasks access. "unreachable" is never stored. */
type StoredResult = Exclude<AssignedTasksResult, { status: "unreachable" }>;

class TasksUnreachable extends Error {}

/** Cache key of the signed-in user's assigned tasks; null before sign-in. */
function myTasksKey(): string | null {
  const scope = accountScope();
  return scope ? cacheKey(scope, "workspace:my-tasks") : null;
}

const CLOSED_STATUSES = new Set<string>(["done", "canceled", "archived"]);

export function isOpenTask(t: Pick<TaskItem, "status">) {
  return !CLOSED_STATUSES.has(t.status);
}

interface MyTasksState {
  tasks: TaskItem[];
  isLoading: boolean;
  error: string | null;
  /** The tasks service refused the token or the user isn't in a workspace there. */
  noAccess: boolean;
  /** Epoch ms of the last successful load; null = never loaded. */
  lastFetchedAt: number | null;
  fetchMyTasks: () => Promise<void>;
  /** Optimistic status change; reverts if the backend call fails. */
  setTaskStatus: (taskId: string, status: TaskStatus) => Promise<boolean>;
}

let inFlight: Promise<void> | null = null;
let refetchQueued = false;

export const useMyTasksStore = create<MyTasksState>()((set, get) => ({
  tasks: [],
  isLoading: false,
  error: null,
  noAccess: false,
  lastFetchedAt: null,

  fetchMyTasks: () => {
    // Collapse concurrent calls; if one arrives mid-flight, run once more
    // afterwards so the caller sees data that includes its change.
    if (inFlight) {
      refetchQueued = true;
      return inFlight;
    }
    inFlight = (async () => {
      set({ isLoading: true });
      const apply = (res: StoredResult) => {
        if (res.status === "ok") set({ tasks: res.tasks, error: null, noAccess: false, lastFetchedAt: Date.now(), isLoading: false });
        else set({ tasks: [], error: null, noAccess: true, lastFetchedAt: Date.now(), isLoading: false });
      };
      // The workspace comes from the tasks service's own list for this user (not a constant).
      const fetcher = async (): Promise<StoredResult> => {
        const res = await fetchAssignedTasksResult();
        if (res.status === "unreachable") throw new TasksUnreachable();
        return res;
      };
      try {
        const key = myTasksKey();
        // A stored answer is applied at once; a failed re-check then keeps it on screen.
        if (key) await cachedFetch<StoredResult>(key, fetcher, { onData: apply });
        else apply(await fetcher());
      } catch (err) {
        set(
          err instanceof TasksUnreachable
            ? { error: "Service is not available right now. Please try again in a moment.", noAccess: false }
            : { error: "Couldn't load your tasks." },
        );
      } finally {
        set({ isLoading: false });
        inFlight = null;
        if (refetchQueued) {
          refetchQueued = false;
          void get().fetchMyTasks();
        }
      }
    })();
    return inFlight;
  },

  setTaskStatus: async (taskId, status) => {
    const prev = get().tasks.find((t) => t.id === taskId);
    if (!prev) return false;
    const write = (next: TaskStatus) => {
      set((s) => ({ tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, status: next } : t)) }));
      const key = myTasksKey();
      if (key) {
        void updateCached<StoredResult>(key, (cur) =>
          cur?.status === "ok" ? { ...cur, tasks: cur.tasks.map((t) => (t.id === taskId ? { ...t, status: next } : t)) } : cur,
        ).catch(() => undefined);
      }
    };
    write(status);
    const res = await tasksApi.updateTaskStatus(taskId, status);
    if (!res.isLive) {
      write(prev.status);
      return false;
    }
    return true;
  },
}));

/** Ask every consumer to reload the user's assigned tasks. Safe to call anywhere. */
export function refreshMyTasks() {
  if (typeof window === "undefined") return;
  eventBus.emit(CustomEventKey.RefreshMyTasks);
}

// One global listener, registered once on the client (guarded against HMR
// re-evaluating this module and stacking duplicate listeners).
if (typeof window !== "undefined" && !(window as any).__airsendMyTasksListener) {
  (window as any).__airsendMyTasksListener = true;
  eventBus.on(CustomEventKey.RefreshMyTasks, () => {
    void useMyTasksStore.getState().fetchMyTasks();
  });
}

/** Load once on mount if nothing has been loaded yet. */
export function useEnsureMyTasks() {
  useEffect(() => {
    const s = useMyTasksStore.getState();
    if (s.lastFetchedAt === null && !s.isLoading) void s.fetchMyTasks();
  }, []);
}

/** Number of open tasks assigned to me — triggers the initial load. */
export function useMyPendingTaskCount() {
  useEnsureMyTasks();
  return useMyTasksStore((s) => s.tasks.filter(isOpenTask).length);
}
