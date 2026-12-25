import { useTranslation } from "react-i18next";
import PageTitle from "../../page-title";
import useAuth from "../../providers/auth-provider/hooks/use-auth";
import { AutosaveNote } from "../autosave-note";
import { SettingsPage } from "../settings-page";
import { OwnershipSection } from "./ownership-section";
import { useWorkspaceAutosave } from "./use-workspace-autosave";
import { WorkspaceDangerZone } from "./workspace-danger-zone";
import { WorkspaceDetailsSection } from "./workspace-details-section";
import { getWorkspaceDescription } from "./workspace-form-values";
import useActiveWorkspace from "../../../_hooks/queries/workspace/use-active-workspace";
import useGetFullWorkspace from "../../../_hooks/queries/workspace/use-get-full-workspace";
import { useWorkspacePermission } from "../../../_hooks/use-workspace-permission";

export function WorkspaceGeneralPage() {
  const { t } = useTranslation();
  const { user: currentUser } = useAuth();
  const { data: workspace } = useActiveWorkspace();
  const { data: fullWorkspace } = useGetFullWorkspace({
    workspaceId: workspace?.id,
  });
  const { canManageWorkspace, canDeleteWorkspace, isOwner } =
    useWorkspacePermission();
  const canEdit = canManageWorkspace();
  const canDelete = canDeleteWorkspace();
  const workspaceName = workspace?.name ?? "";
  const form = useWorkspaceAutosave({
    workspaceId: workspace?.id,
    name: workspace?.name,
    description: getWorkspaceDescription(workspace),
    canEdit,
  });

  return (
    <>
      <PageTitle title={t("settings:workspaceGeneral.pageTitle")} />
      <SettingsPage
        title={t("settings:workspaceGeneral.title")}
        description={
          workspaceName
            ? t("settings:workspaceGeneral.subtitle", { name: workspaceName })
            : undefined
        }
        actions={canEdit ? <AutosaveNote /> : undefined}
      >
        <WorkspaceDetailsSection form={form} canEdit={canEdit} />
        {isOwner ? (
          <OwnershipSection
            workspaceId={workspace?.id}
            workspaceName={workspaceName}
            members={fullWorkspace?.members ?? []}
            currentUserId={currentUser?.id}
          />
        ) : null}
        {canDelete ? (
          <WorkspaceDangerZone
            workspaceId={workspace?.id}
            workspaceName={workspaceName}
          />
        ) : null}
      </SettingsPage>
    </>
  );
}
