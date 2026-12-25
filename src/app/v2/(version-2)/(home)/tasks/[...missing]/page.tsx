"use client";

import { RouteNotFound } from "@tasks/_components/common/route-states";

// Any /v2/tasks URL that isn't a page.
export default function TasksNotFound() {
  return <RouteNotFound />;
}
