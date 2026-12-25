import { useTranslation } from "react-i18next";
import { AutomationCard } from "./automation-card";
import { AutomationsEmpty } from "./automations-empty";
import { AutomationsSkeleton } from "./automations-skeleton";
import { ConnectMoreNote } from "./connect-more-note";
import { useRepositoryConnections } from "./use-repository-connections";
import { planRuleChange } from "./plan-rule-change";
import type { RepositoryProviderId } from "./repository-providers";
import type { WorkflowEvent } from "./workflow-events";
import { errorMessage } from "../error-message";
import { useDeleteWorkflowRule } from "../../../_hooks/mutations/workflow-rule/use-delete-workflow-rule";
import { useUpsertWorkflowRule } from "../../../_hooks/mutations/workflow-rule/use-upsert-workflow-rule";
import { useGetColumns } from "../../../_hooks/queries/column/use-get-columns";
import { useGetWorkflowRules } from "../../../_hooks/queries/workflow-rule/use-get-workflow-rules";
import { useWorkspacePermission } from "../../../_hooks/use-workspace-permission";
import { toast } from "../../../_lib/toast";

type AutomationsSectionProps = {
  projectId: string;
};

export function AutomationsSection({ projectId }: AutomationsSectionProps) {
  const { t } = useTranslation();
  const connections = useRepositoryConnections(projectId);
  const { data: columns = [], isLoading: columnsLoading } =
    useGetColumns(projectId);
  const { data: rules = [], isLoading: rulesLoading } =
    useGetWorkflowRules(projectId);
  const { mutateAsync: upsertRule } = useUpsertWorkflowRule();
  const { mutateAsync: deleteRule } = useDeleteWorkflowRule();
  const { canUpdateProjects } = useWorkspacePermission();
  const canEdit = canUpdateProjects();

  const changeRule = async (
    provider: RepositoryProviderId,
    event: WorkflowEvent,
    columnId: string | null,
  ) => {
    const change = planRuleChange(rules, provider, event, columnId);
    try {
      if (change.type === "upsert") {
        await upsertRule({
          projectId,
          data: {
            integrationType: provider,
            eventType: event,
            columnId: change.columnId,
          },
        });
      }
      if (change.type === "delete") {
        await deleteRule({ id: change.id, projectId });
      }
    } catch (error) {
      toast.error(errorMessage(error, t("settings:workflowEditor.toastError")));
    }
  };

  if (
    columnsLoading ||
    rulesLoading ||
    connections.some((connection) => connection.status.state === "loading")
  ) {
    return <AutomationsSkeleton />;
  }

  const connected = connections.filter(
    (connection) =>
      connection.status.state === "connected" ||
      connection.status.state === "paused",
  );
  const disconnected = connections.filter(
    (connection) => connection.status.state === "disconnected",
  );

  if (connected.length === 0) {
    return <AutomationsEmpty projectId={projectId} />;
  }

  return (
    <>
      {connected.map((connection) => (
        <AutomationCard
          key={connection.id}
          connection={connection}
          columns={columns}
          rules={rules.filter((rule) => rule.integrationType === connection.id)}
          canEdit={canEdit}
          onChange={(event, columnId) =>
            changeRule(connection.id, event, columnId)
          }
        />
      ))}
      {disconnected.length > 0 ? (
        <ConnectMoreNote
          projectId={projectId}
          providers={disconnected.map((connection) => connection.name)}
        />
      ) : null}
    </>
  );
}
