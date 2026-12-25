"use client";

import { useTranslation } from "react-i18next";
import AdminOverviewPanel from "../../../../../_components/admin/overview/admin-overview-panel";
import PageTitle from "../../../../../_components/page-title";


export default function RouteComponent() {
  const { t } = useTranslation();
  return (
    <>
      <PageTitle title={t("settings:adminOverview.title")} />
      <AdminOverviewPanel />
    </>
  );
}
