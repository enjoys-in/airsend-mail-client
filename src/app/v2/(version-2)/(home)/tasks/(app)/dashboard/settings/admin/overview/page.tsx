"use client";

import { useTranslation } from "react-i18next";
import AdminOverviewPanel from "@tasks/_components/admin/overview/admin-overview-panel";
import PageTitle from "@tasks/_components/page-title";


export default function RouteComponent() {
  const { t } = useTranslation();
  return (
    <>
      <PageTitle title={t("settings:adminOverview.title")} />
      <AdminOverviewPanel />
    </>
  );
}
