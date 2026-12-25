"use client";

import { useTranslation } from "react-i18next";
import RolesPanel from "@tasks/_components/admin/roles/roles-panel";
import PageTitle from "@tasks/_components/page-title";


export default function RouteComponent() {
  const { t } = useTranslation();

  return (
    <>
      <PageTitle title={t("settings:adminRoles.title")} />
      <RolesPanel />
    </>
  );
}
