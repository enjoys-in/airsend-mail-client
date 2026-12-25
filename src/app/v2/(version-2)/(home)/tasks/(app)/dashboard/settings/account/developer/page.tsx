"use client";

import { useTranslation } from "react-i18next";
import PageTitle from "../../../../../_components/page-title";
import { ApiKeysSettings } from "../../../../../_components/settings/api-keys/api-keys-settings";


export default function RouteComponent() {
  const { t } = useTranslation();

  return (
    <>
      <PageTitle title={t("settings:developerPage.pageTitle")} />
      <ApiKeysSettings />
    </>
  );
}
