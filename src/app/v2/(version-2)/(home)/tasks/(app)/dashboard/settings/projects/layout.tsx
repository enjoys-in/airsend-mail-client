"use client";

import type { ReactNode } from "react";
import { useLocation, useNavigate } from "../../../../_lib/navigation";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { SettingsPage } from "../../../../_components/settings/settings-page";
import useGetProjects from "../../../../_hooks/queries/project/use-get-projects";
import useActiveWorkspace from "../../../../_hooks/queries/workspace/use-active-workspace";

export default function RouteComponent({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { data: workspace } = useActiveWorkspace();
  const location = useLocation();
  const navigate = useNavigate();
  const { data: projects } = useGetProjects({
    workspaceId: workspace?.id ?? "",
  });
  const isProjectsRoot =
    location.pathname.replace(/\/+$/, "") === "/dashboard/settings/projects";

  useEffect(() => {
    if (!isProjectsRoot || !projects?.length) return;

    void navigate({
      to: "/dashboard/settings/projects/$projectId/general",
      params: { projectId: projects[0].id },
      replace: true,
    });
  }, [isProjectsRoot, navigate, projects]);

  if (isProjectsRoot && projects?.length === 0) {
    return (
      <SettingsPage
        title={t("navigation:sidebar.projects")}
        description={t("settings:projectSwitcher.noProjects")}
      />
    );
  }

  return children;
}
