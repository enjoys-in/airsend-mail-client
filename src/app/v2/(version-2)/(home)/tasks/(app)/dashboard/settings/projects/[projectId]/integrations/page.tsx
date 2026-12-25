"use client";

import { useParams } from "../../../../../../_lib/navigation";
import { useProjectWebSocket } from "../../../../../../_hooks/use-project-websocket";
import { useTranslation } from "react-i18next";
import PageTitle from "../../../../../../_components/page-title";
import { filterEnabledIntegrations } from "../../../../../../_components/project/integrations/filter-enabled-integrations";
import { INTEGRATIONS } from "../../../../../../_components/project/integrations/integration-definitions";
import { IntegrationsGroup } from "../../../../../../_components/project/integrations/integrations-group";
import { useIntegrationStatuses } from "../../../../../../_components/project/integrations/use-integration-statuses";
import { SettingsPage } from "../../../../../../_components/settings/settings-page";
import useGetConfig from "../../../../../../_hooks/queries/config/use-get-config";


export default function RouteComponent() {
  const { t } = useTranslation();
  const { projectId } = useParams();
  useProjectWebSocket(projectId);
  const { statuses, retry } = useIntegrationStatuses(projectId);
  const { data: config } = useGetConfig();
  const integrations = filterEnabledIntegrations(
    INTEGRATIONS,
    config?.disabledIntegrations ?? [],
    statuses,
  );
  const groups = [
    {
      title: t("settings:projectIntegrations.codeHostingTitle"),
      category: "code",
    },
    { title: t("settings:projectIntegrations.chatTitle"), category: "chat" },
  ] as const;

  return (
    <>
      <PageTitle title={t("settings:projectIntegrations.pageTitle")} />
      <SettingsPage
        title={t("settings:projectIntegrations.title")}
        description={t("settings:projectIntegrations.subtitle")}
      >
        {groups.map(({ title, category }) => {
          const shown = integrations.filter(
            (integration) => integration.category === category,
          );
          return shown.length > 0 ? (
            <IntegrationsGroup
              key={category}
              title={title}
              integrations={shown}
              projectId={projectId}
              statuses={statuses}
              disabledProviders={config?.disabledIntegrations ?? []}
              onRetry={retry}
            />
          ) : null;
        })}
      </SettingsPage>
    </>
  );
}
