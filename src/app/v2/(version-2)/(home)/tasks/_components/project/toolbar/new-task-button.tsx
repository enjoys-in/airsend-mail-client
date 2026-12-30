import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import CreateTaskModal from "../../shared/modals/create-task-modal";
import { Button } from "../../ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "../../ui/tooltip";

/**
 * "New task" in a project toolbar (Board, Calendar, Gantt): without it a task could only be created with the `c`
 * shortcut or the command palette, which touch screens don't have.
 */
export function NewTaskButton({ projectId }: { projectId?: string | string[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const label = t("workspace:home.newTask");

  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button variant="ghost" size="icon-sm" aria-label={label} onClick={() => setOpen(true)} />
          }
        >
          <Plus />
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <CreateTaskModal
        open={open}
        projectId={typeof projectId === "string" ? projectId : undefined}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
