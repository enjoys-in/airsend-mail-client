"use client";

import { createContext, useContext } from "react";
import type { Session } from "@tasks/_lib/ensure-session";

// The session the signed-in pages were opened with (see `(app)/layout.tsx`). Null outside them.
export const TasksSessionContext = createContext<Session | null>(null);

export function useTasksSession(): Session | null {
  return useContext(TasksSessionContext);
}
