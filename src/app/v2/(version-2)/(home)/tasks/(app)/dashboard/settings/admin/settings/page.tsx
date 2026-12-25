"use client";

import { useTranslation } from "react-i18next";
import InstanceSettingsPanel from "../../../../../_components/admin/settings/instance-settings-panel";
import PageTitle from "../../../../../_components/page-title";


export default function RouteComponent() {
  const { t } = useTranslation();

  return (
    <>
      <PageTitle title={t("settings:adminSettings.title")} />
      <InstanceSettingsPanel />
    </>
  );
}
