"use client";

import { useValidatedSearch } from "@tasks/_lib/navigation";
import { useTranslation } from "react-i18next";
import UserManagementPanel from "@tasks/_components/admin/user-management/user-management-panel";
import PageTitle from "@tasks/_components/page-title";

const validateSearch = (search: Record<string, unknown>): { role?: string } =>
  typeof search.role === "string" && search.role !== ""
    ? { role: search.role }
    : {};

export default function RouteComponent() {
const { t } = useTranslation();
const { role } = useValidatedSearch(validateSearch);

  return (
    <>
      <PageTitle title={t("settings:adminUsers.title")} />
      <UserManagementPanel key={role} initialRole={role} />
    </>
  );
}
