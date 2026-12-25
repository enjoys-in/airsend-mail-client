"use client";

import { useTranslation } from "react-i18next";
import WorkspaceManagementPanel from "../../../../../_components/admin/workspace-management/workspace-management-panel";
import PageTitle from "../../../../../_components/page-title";


export default function RouteComponent() {
  const { t } = useTranslation();

  return (
    <>
      <PageTitle title={t("settings:adminWorkspaces.title")} />
      <WorkspaceManagementPanel />
    </>
  );
}
