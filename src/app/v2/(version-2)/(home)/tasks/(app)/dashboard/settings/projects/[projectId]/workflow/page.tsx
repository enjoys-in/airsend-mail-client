"use client";

import { useParams } from "../../../../../../_lib/navigation";
import { useTranslation } from "react-i18next";
import PageTitle from "../../../../../../_components/page-title";
import { AutomationsSection } from "../../../../../../_components/project/automations/automations-section";
import { ColumnList } from "../../../../../../_components/project/columns/column-list";
import { AutosaveNote } from "../../../../../../_components/settings/autosave-note";
import { SettingsPage } from "../../../../../../_components/settings/settings-page";
import { SettingsSection } from "../../../../../../_components/settings/settings-section";


export default function RouteComponent() {
  const { t } = useTranslation();
  const { projectId } = useParams();

  return (
    <>
      <PageTitle title={t("settings:projectWorkflow.pageTitle")} />
      <SettingsPage
        title={t("settings:projectWorkflow.title")}
        description={t("settings:projectWorkflow.subtitle")}
        actions={<AutosaveNote />}
      >
        <SettingsSection
          title={t("settings:projectWorkflow.columnsTitle")}
          description={t("settings:projectWorkflow.columnsDescription")}
        >
          <ColumnList projectId={projectId} />
        </SettingsSection>
        <SettingsSection
          title={t("settings:projectWorkflow.automationTitle")}
          description={t("settings:projectWorkflow.automationDescription")}
        >
          <AutomationsSection projectId={projectId} />
        </SettingsSection>
      </SettingsPage>
    </>
  );
}
