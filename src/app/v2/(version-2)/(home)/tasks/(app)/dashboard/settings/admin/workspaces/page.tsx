"use client";

import { useTranslation } from "react-i18next";
import WorkspaceManagementPanel from "@tasks/_components/admin/workspace-management/workspace-management-panel";
import PageTitle from "@tasks/_components/page-title";


export default function RouteComponent() {
  const { t } = useTranslation();

  return (
    <>
      <PageTitle title={t("settings:adminWorkspaces.title")} />
      <WorkspaceManagementPanel />
    </>
  );
}
