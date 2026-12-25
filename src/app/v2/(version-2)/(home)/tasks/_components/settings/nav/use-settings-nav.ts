import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { buildSettingsNav } from "./build-settings-nav";
import useAdminAccess from "../../../_hooks/queries/admin/use-admin-access";
import useGetConfig from "../../../_hooks/queries/config/use-get-config";
import useGetProjects from "../../../_hooks/queries/project/use-get-projects";
import useActiveWorkspace from "../../../_hooks/queries/workspace/use-active-workspace";
import { useCanImport } from "../../../_hooks/use-can-import";

export function useSettingsNav() {
  const { t } = useTranslation();
  const { data: workspace } = useActiveWorkspace();
  const { data: projects } = useGetProjects({
    workspaceId: workspace?.id ?? "",
  });
  const { data: config } = useGetConfig();
  const { permissions: adminPermissions } = useAdminAccess();
  const { canImport } = useCanImport();

  return useMemo(
    () =>
      buildSettingsNav({
        t,
        workspaceName: workspace?.name,
        billingEnabled: Boolean(config?.billingEnabled),
        canImport,
        adminPermissions,
        projects: projects ?? [],
      }),
    [
      t,
      workspace?.name,
      config?.billingEnabled,
      canImport,
      adminPermissions,
      projects,
    ],
  );
}
