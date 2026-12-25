"use client";

import { useTranslation } from "react-i18next";
import AuditLogPanel from "@tasks/_components/admin/audit-log/audit-log-panel";
import PageTitle from "@tasks/_components/page-title";


export default function RouteComponent() {
  const { t } = useTranslation();

  return (
    <>
      <PageTitle title={t("settings:adminAuditLog.title")} />
      <AuditLogPanel />
    </>
  );
}
