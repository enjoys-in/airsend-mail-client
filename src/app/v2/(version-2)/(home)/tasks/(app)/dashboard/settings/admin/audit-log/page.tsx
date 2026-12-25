"use client";

import { useTranslation } from "react-i18next";
import AuditLogPanel from "../../../../../_components/admin/audit-log/audit-log-panel";
import PageTitle from "../../../../../_components/page-title";


export default function RouteComponent() {
  const { t } = useTranslation();

  return (
    <>
      <PageTitle title={t("settings:adminAuditLog.title")} />
      <AuditLogPanel />
    </>
  );
}
