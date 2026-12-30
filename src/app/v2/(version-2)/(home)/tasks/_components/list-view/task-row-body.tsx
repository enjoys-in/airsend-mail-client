import { useTranslation } from "react-i18next";
import { CardFieldList } from "../custom-fields/card-field-list";
import { useTaskCardFields } from "../custom-fields/use-task-card-fields";
import TaskPriorityPopover from "../task/task-priority-popover";
import { TaskPullRequests } from "../task/task-pull-requests";
import { TaskRecurrenceBadge } from "../task/task-recurrence-badge";
import { AssigneeButton } from "../task-chips/assignee-button";
import { ChecklistChip } from "../task-chips/checklist-chip";
import { DueDateChip } from "../task-chips/due-date-chip";
import { LabelChips } from "../task-chips/label-chips";
import { stopCardEvents } from "../task-chips/stop-card-events";
import { SubtasksChip } from "../task-chips/subtasks-chip";
import { cn } from "../../_lib/cn";
import { getPriorityLabel } from "../../_lib/i18n/domain";
import { getPriorityIcon } from "../../_lib/priority";
import { useUserPreferencesStore } from "../../_store/user-preferences";
import type Task from "../../_types/task";

const inlineMetaClass =
  "h-5 gap-1 border-transparent bg-transparent px-1 font-normal text-muted-foreground hover:border-transparent hover:text-foreground data-popup-open:border-transparent";

const rowButtonClass =
  "flex shrink-0 cursor-pointer items-center rounded-md outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/25 data-popup-open:bg-accent";

type TaskRowBodyProps = {
  task: Task;
  projectSlug: string | undefined;
  workspaceId: string;
  isCompleted: boolean;
  assigneeName: string | null | undefined;
  assigneeImage: string | null | undefined;
  showPullRequests?: boolean;
};

export function TaskRowBody({
  task,
  projectSlug,
  workspaceId,
  isCompleted,
  assigneeName,
  assigneeImage,
  showPullRequests = true,
}: TaskRowBodyProps) {
  const { t } = useTranslation();
  const {
    showAssignees,
    showPriority,
    showDueDates,
    showLabels,
    showTaskNumbers,
    showTaskItemCounts,
  } = useUserPreferencesStore();
  const cardFields = useTaskCardFields(task.projectId, task.id);
  const priorityLabel = `${t("tasks:priority.label")}: ${getPriorityLabel(task.priority ?? "")}`;

  return (
    <>
      {showPriority && (
        <TaskPriorityPopover task={task}>
          <button
            type="button"
            aria-label={priorityLabel}
            title={priorityLabel}
            className={cn(
              rowButtonClass,
              "size-5.5 justify-center [&_svg]:size-3.5",
            )}
            {...stopCardEvents}
          >
            {getPriorityIcon(task.priority ?? "")}
          </button>
        </TaskPriorityPopover>
      )}
      {showTaskNumbers && (
        // Container queries (the list's scroll box is the @container): narrow lists keep room for the title
        <span className="w-13 shrink-0 truncate font-mono text-muted-foreground text-xs @max-md:hidden">
          {projectSlug}-{task.number}
        </span>
      )}

      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="truncate text-foreground text-sm">{task.title}</span>
        <div className="flex shrink-0 items-center gap-0.5">
          <SubtasksChip
            task={task}
            workspaceId={workspaceId}
            className={inlineMetaClass}
          />
          {showTaskItemCounts && (
            <ChecklistChip task={task} className={inlineMetaClass} />
          )}
          <TaskRecurrenceBadge task={task} />
          {showPullRequests && (
            <TaskPullRequests
              externalLinks={task.externalLinks}
              className={cn(inlineMetaClass, "rounded-md")}
            />
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-1 @max-xl:hidden">
        <CardFieldList fields={cardFields} max={3} />
        {showLabels && (
          <LabelChips task={task} workspaceId={workspaceId} max={2} />
        )}
      </div>

      {showDueDates && (
        <div className="flex w-auto shrink-0 justify-end @lg:w-24">
          <DueDateChip task={task} isCompleted={isCompleted} />
        </div>
      )}

      {showAssignees && (
        <AssigneeButton
          task={task}
          workspaceId={workspaceId}
          name={assigneeName}
          image={assigneeImage}
          avatarClassName="size-5.5 text-[9px]"
        />
      )}
    </>
  );
}
