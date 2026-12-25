import { buildHref } from "@tasks/_lib/navigation";
import {
  PROJECT_ROUTE_PATHS,
  type ProjectView,
  routeForView,
} from "./project-views";

export function useProjectViewHref(
  view: ProjectView,
  workspaceId: string,
  projectId: string,
) {
  return buildHref({
    to: PROJECT_ROUTE_PATHS[routeForView(view)],
    params: { workspaceId, projectId },
  });
}
