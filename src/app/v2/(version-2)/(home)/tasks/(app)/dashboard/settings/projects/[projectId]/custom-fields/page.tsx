"use client";

import { useParams } from "../../../../../../_lib/navigation";
import { useTranslation } from "react-i18next";
import PageTitle from "../../../../../../_components/page-title";
import { CustomFieldsPage } from "../../../../../../_components/project/custom-fields/custom-fields-page";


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
