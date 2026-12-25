import { redirect } from "next/navigation";
import { withTasksBasePath } from "../../../../../../_lib/base-path";

// A project opens on its board.
export default async function ProjectIndexPage({
  params,
}: {
  params: Promise<{ workspaceId: string; projectId: string }>;
}) {
  const { workspaceId, projectId } = await params;
  redirect(
    withTasksBasePath(`/dashboard/workspace/${workspaceId}/project/${projectId}/board`),
  );
}
