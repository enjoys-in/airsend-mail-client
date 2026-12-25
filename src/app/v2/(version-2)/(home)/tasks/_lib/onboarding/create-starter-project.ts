import createProject from "../../_fetchers/project/create-project";
import importTasks, { type TaskToImport } from "../../_fetchers/task/import-tasks";
import generateProjectSlug from "../generate-project-id";

export const FALLBACK_PROJECT_SLUG = "PRJ";

export async function createStarterProject({
  workspaceId,
  name,
  tasks,
}: {
  workspaceId: string;
  name: string;
  tasks: TaskToImport[];
}) {
  const project = await createProject({
    name,
    slug: generateProjectSlug(name) || FALLBACK_PROJECT_SLUG,
    workspaceId,
    icon: "Layout",
  });
  await importTasks(project.id, tasks).catch(() => undefined);
  return project.id;
}
