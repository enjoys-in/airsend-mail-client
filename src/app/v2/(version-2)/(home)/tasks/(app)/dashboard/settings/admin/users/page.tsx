"use client";

import { useValidatedSearch } from "../../../../../_lib/navigation";
import { useTranslation } from "react-i18next";
import UserManagementPanel from "../../../../../_components/admin/user-management/user-management-panel";
import PageTitle from "../../../../../_components/page-title";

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
