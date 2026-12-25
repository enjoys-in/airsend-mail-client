import { useParams } from "../../../_lib/navigation";
import { Globe, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import PageTitle from "../../page-title";
import { PublicLinkUrlRow } from "./public-link-url-row";
import { useCanShareProject } from "./use-can-share-project";
import { useToggleProjectPublic } from "./use-toggle-project-public";
import { SettingsCard } from "../settings-card";
import { SettingsNote } from "../settings-note";
import { SettingsPage } from "../settings-page";
import { SettingsRow } from "../settings-row";
import { SettingsSection } from "../settings-section";
import { StatusBadge } from "../status-badge";
import { Switch } from "../../ui/switch";
import useGetProject from "../../../_hooks/queries/project/use-get-project";
import useActiveWorkspace from "../../../_hooks/queries/workspace/use-active-workspace";

export function ProjectVisibilityPage() {
  const { t } = useTranslation();
  const { projectId } = useParams({ strict: false });
  const { data: workspace } = useActiveWorkspace();
  const { data: project } = useGetProject({
    id: projectId || "",
    workspaceId: workspace?.id || "",
  });
  const canShare = useCanShareProject();
  const togglePublic = useToggleProjectPublic(project, workspace?.id);
  const isPublic = Boolean(project?.isPublic);
  const publicUrl = project?.id
    ? `${window.location.origin}/public-project/${project.id}`
    : "";
  const workspaceName =
    workspace?.name ?? t("settings:projectVisibility.thisWorkspace");

  return (
    <>
      <PageTitle title={t("settings:projectVisibility.pageTitle")} />
      <SettingsPage
        title={t("settings:projectVisibility.title")}
        description={
          project?.name
            ? t("settings:projectVisibility.subtitle", {
                project: project.name,
                workspace: workspaceName,
              })
            : undefined
        }
      >
        <SettingsSection title={t("settings:projectVisibility.sectionTitle")}>
          <SettingsCard>
            <SettingsRow
              icon={<Users />}
              title={t("settings:projectVisibility.membersTitle", {
                workspace: workspaceName,
              })}
              description={t("settings:projectVisibility.membersDescription")}
            >
              <span className="text-xs text-muted-foreground">
                {t("settings:projectVisibility.always")}
              </span>
            </SettingsRow>
            <SettingsRow
              icon={<Globe />}
              title={t("settings:projectVisibility.publicAccess")}
              badge={
                isPublic ? (
                  <StatusBadge tone="success">
                    {t("settings:projectVisibility.on")}
                  </StatusBadge>
                ) : null
              }
              description={t("settings:projectVisibility.publicAccessHint")}
            >
              <Switch
                aria-label={t("settings:projectVisibility.publicAccess")}
                checked={isPublic}
                onCheckedChange={canShare ? togglePublic : undefined}
                disabled={!canShare}
              />
            </SettingsRow>
            {isPublic && publicUrl ? (
              <PublicLinkUrlRow url={publicUrl} />
            ) : null}
          </SettingsCard>
          <SettingsNote>{t("settings:projectVisibility.offNote")}</SettingsNote>
        </SettingsSection>
      </SettingsPage>
    </>
  );
}
