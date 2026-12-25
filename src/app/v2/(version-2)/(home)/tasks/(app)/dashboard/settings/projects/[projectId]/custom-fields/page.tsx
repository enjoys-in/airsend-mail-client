"use client";

import { useParams } from "@tasks/_lib/navigation";
import { useTranslation } from "react-i18next";
import PageTitle from "@tasks/_components/page-title";
import { CustomFieldsPage } from "@tasks/_components/project/custom-fields/custom-fields-page";


export default function RouteComponent() {
  const { t } = useTranslation();
  const { projectId } = useParams();

  return (
    <>
      <PageTitle title={t("settings:projectCustomFields.pageTitle")} />
      <CustomFieldsPage projectId={projectId} />
    </>
  );
}
