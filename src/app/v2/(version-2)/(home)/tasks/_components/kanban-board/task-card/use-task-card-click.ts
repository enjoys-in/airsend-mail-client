import { useNavigate } from "../../../_lib/navigation";
import useActiveWorkspace from "../../../_hooks/queries/workspace/use-active-workspace";
import { isOwnDomEvent } from "../../../_lib/is-own-dom-event";
import useBulkSelectionStore from "../../../_store/bulk-selection";
import useProjectStore from "../../../_store/project";
import type Task from "../../../_types/task";

export function useTaskCardClick(task: Task) {
  const { data: workspace } = useActiveWorkspace();
  const navigate = useNavigate();
  const toggleSelection = useBulkSelectionStore(
    (state) => state.toggleSelection,
  );
  const selectRange = useBulkSelectionStore((state) => state.selectRange);
  const setSelectionAnchor = useBulkSelectionStore(
    (state) => state.setSelectionAnchor,
  );

  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    if (
      !useProjectStore.getState().project ||
      !task ||
      !workspace ||
      !isOwnDomEvent(e)
    )
      return;

    if (e.shiftKey) {
      e.preventDefault();
      selectRange(task.id);
      return;
    }

    if (e.metaKey || e.ctrlKey) {
      e.preventDefault();
      toggleSelection(task.id);
      return;
    }

    // Touch, while selecting (started from the long-press menu): a tap adds or removes the task, as Ctrl-click does
    const pointerType = (e.nativeEvent as PointerEvent).pointerType;
    if (
      (pointerType === "touch" || pointerType === "pen") &&
      useBulkSelectionStore.getState().selectedTaskIds.size > 0
    ) {
      e.preventDefault();
      toggleSelection(task.id);
      return;
    }

    setSelectionAnchor(task.id);
    const currentParams = new URLSearchParams(window.location.search);
    const currentTaskId = currentParams.get("taskId");

    if (currentTaskId === task.id) {
      navigate({
        to: ".",
        search: {},
      });
    } else {
      navigate({
        to: ".",
        search: { taskId: task.id },
      });
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.target !== e.currentTarget) return;
    if (e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
      selectRange(task.id);
    }
  };

  return { handleClick, handleKeyDown };
}
