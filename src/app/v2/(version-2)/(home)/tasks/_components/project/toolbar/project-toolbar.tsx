import { type ReactNode, useId } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../ui/button";
import { Switch } from "../../ui/switch";
import { DisplaySection } from "../display/display-section";
import { DisplayMenu } from "../display/display-menu";
import { FilterMenu } from "../task-filters/filter-menu";
import { useFilterShortcuts } from "../task-filters/use-filter-shortcuts";
import { ProjectSearch } from "./project-search";
import type { ProjectTaskView } from "./use-project-task-view";

type ProjectToolbarProps = {
  view: ProjectTaskView;
  display: ReactNode;
  actions?: ReactNode;
};

export function ProjectToolbar({
  view,
  display,
  actions,
}: ProjectToolbarProps) {
  const { t } = useTranslation();
  const includeSubtasksId = useId();
  useFilterShortcuts(view.subjects, view.filters.clearFilters);

  return (
    <>
      {actions && (
        <>
          {actions}
          <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />
        </>
      )}
      <ProjectSearch value={view.search} onChange={view.setSearch} />
      <FilterMenu
        subjects={view.subjects}
        activeCount={view.filters.activeFilterCount}
      />
      <DisplayMenu>
        <DisplaySection>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor={includeSubtasksId} className="text-sm">
              {t("tasks:display.includeSubtasks")}
            </label>
            <Switch
              id={includeSubtasksId}
              checked={view.filters.includeSubtasks}
              onCheckedChange={view.filters.setIncludeSubtasks}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={!view.filters.hasIncludeSubtasksOverride}
            onClick={() => view.filters.setIncludeSubtasks(null)}
          >
            {t("tasks:display.useProjectDefault")}
          </Button>
        </DisplaySection>
        {display}
      </DisplayMenu>
    </>
  );
}
