"use client";

import { useTranslation } from "react-i18next";
import SystemStatusPanel from "@tasks/_components/admin/system/system-status-panel";
import PageTitle from "@tasks/_components/page-title";


export default function RouteComponent() {
  const { t } = useTranslation();

  return (
    <>
      <PageTitle title={t("settings:adminSystem.title")} />
      <SystemStatusPanel />
    </>
  );
}
