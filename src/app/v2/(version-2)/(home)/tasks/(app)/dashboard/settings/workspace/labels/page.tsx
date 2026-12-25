"use client";

import { useTranslation } from "react-i18next";
import PageTitle from "@tasks/_components/page-title";
import { LabelsSettings } from "@tasks/_components/settings/labels/labels-settings";


export default function RouteComponent() {
  const { t } = useTranslation();

  return (
    <>
      <PageTitle title={t("settings:workspaceLabels.pageTitle")} />
      <LabelsSettings />
    </>
  );
}
