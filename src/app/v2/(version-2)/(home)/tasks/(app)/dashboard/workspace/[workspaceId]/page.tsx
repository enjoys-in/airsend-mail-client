"use client";

import { useParams } from "../../../../_lib/navigation";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { TrialExpiredCallout } from "../../../../_components/billing/trial-expired-callout";
import WorkspaceLayout from "../../../../_components/common/workspace-layout";
import { ActivityFeed } from "../../../../_components/home/activity-feed";
import { getDayPart } from "../../../../_components/home/day-part";
import { HomeProjects } from "../../../../_components/home/home-projects";
import { UpNext } from "../../../../_components/home/up-next";
import { WeekStrip } from "../../../../_components/home/week-strip";
import PageTitle from "../../../../_components/page-title";
import CreateProjectModal from "../../../../_components/shared/modals/create-project-modal";
import CreateTaskModal from "../../../../_components/shared/modals/create-task-modal";
import { Button } from "../../../../_components/ui/button";
import useGetProjects from "../../../../_hooks/queries/project/use-get-projects";
import useGetAssignedTasks from "../../../../_hooks/queries/task/use-get-assigned-tasks";
import { useLocalDay } from "../../../../_hooks/use-local-day";
import { useWorkspacePermission } from "../../../../_hooks/use-workspace-permission";
import { formatDate } from "../../../../_lib/format";
import { useAuth } from "../../../../_components/providers/auth-provider/hooks/use-auth";


export default function RouteComponent() {
  const { t } = useTranslation();
  const day = useLocalDay();
  const { workspaceId } = useParams();
  const { user } = useAuth();
  const fullName = user?.name?.trim();
  const {
    data: assigned,
    isLoading,
    isError,
  } = useGetAssignedTasks(workspaceId);
  const { data: projects } = useGetProjects({ workspaceId }, true);
  const { canCreateTasks, canCreateProjects } = useWorkspacePermission();
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const needsProjectFirst = projects?.length === 0 && canCreateProjects();
  const openCreateProject = canCreateProjects()
    ? () => setIsCreateProjectOpen(true)
    : undefined;

  const greetings = {
    morning: t("workspace:home.greeting.morning"),
    afternoon: t("workspace:home.greeting.afternoon"),
    evening: t("workspace:home.greeting.evening"),
  };

  return (
    <>
      <PageTitle title={t("workspace:home.pageTitle")} />
      <WorkspaceLayout title={t("workspace:home.pageTitle")}>
        <div className="h-full overflow-y-auto">
          <TrialExpiredCallout workspaceId={workspaceId} className="m-4" />
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-9 px-4 py-6 sm:px-6 sm:py-10 lg:px-10">
            <header className="flex items-end justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <p className="font-medium text-[13px] text-muted-foreground">
                  {formatDate(new Date(day), {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
                <h1 className="font-semibold text-3xl text-foreground tracking-tight">
                  {greetings[getDayPart()]}
                  {fullName ? `, ${fullName}` : ""}
                </h1>
              </div>
              {canCreateTasks() && (
                <Button
                  size="sm"
                  onClick={() =>
                    needsProjectFirst
                      ? setIsCreateProjectOpen(true)
                      : setIsCreateTaskOpen(true)
                  }
                >
                  <Plus />
                  {t("workspace:home.newTask")}
                </Button>
              )}
            </header>

            <WeekStrip
              tasks={assigned?.tasks ?? []}
              workspaceId={workspaceId}
            />

            {assigned && assigned.total > assigned.tasks.length && (
              <p className="text-muted-foreground text-xs">
                {t("workspace:home.week.truncated", {
                  shown: assigned.tasks.length,
                  total: assigned.total,
                })}
              </p>
            )}

            <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="flex min-w-0 flex-col gap-9">
                <UpNext
                  tasks={assigned?.tasks}
                  total={assigned?.total ?? 0}
                  isLoading={isLoading}
                  isError={isError}
                  workspaceId={workspaceId}
                />
                <HomeProjects
                  workspaceId={workspaceId}
                  onCreateProject={openCreateProject}
                />
              </div>
              <ActivityFeed workspaceId={workspaceId} />
            </div>
          </div>
        </div>
      </WorkspaceLayout>

      <CreateTaskModal
        open={isCreateTaskOpen}
        onClose={() => setIsCreateTaskOpen(false)}
      />
      <CreateProjectModal
        open={isCreateProjectOpen}
        onClose={() => setIsCreateProjectOpen(false)}
      />
    </>
  );
}
