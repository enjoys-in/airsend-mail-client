import { client } from "../../_packages/libs";
import { HttpError } from "../../_lib/http-error";
import type { TaskRecurrence } from "../../_types/task/recurrence";

async function updateTaskRecurrence(
  taskId: string,
  recurrence: TaskRecurrence | null,
) {
  const response = await client.task.recurrence[":id"].$put({
    param: { id: taskId },
    json: { recurrence },
  });

  if (!response.ok) {
    throw new HttpError(response.status, await response.text());
  }

  return response.json();
}

export default updateTaskRecurrence;
