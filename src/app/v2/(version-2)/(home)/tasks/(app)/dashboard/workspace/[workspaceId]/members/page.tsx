"use client";

import { useParams } from "../../../../../_lib/navigation";
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import WorkspaceLayout from "../../../../../_components/common/workspace-layout";
import PageTitle from "../../../../../_components/page-title";
import InviteTeamMemberModal from "../../../../../_components/team/invite-team-member-modal";
import MembersTable from "../../../../../_components/team/members-table";
import { Button } from "../../../../../_components/ui/button";
import useGetFullWorkspace from "../../../../../_hooks/queries/workspace/use-get-full-workspace";
import { useWorkspacePermission } from "../../../../../_hooks/use-workspace-permission";


export default function RouteComponent() {
  const { t } = useTranslation();
  const { workspaceId } = useParams();
  const { data: workspace } = useGetFullWorkspace({ workspaceId });
  const { canInviteUsers } = useWorkspacePermission();
  const canInvite = Boolean(canInviteUsers());
  const [isInviteOpen, setIsInviteOpen] = useState(false);

  return (
    <>
      <PageTitle title={t("team:members.pageTitle")} />
      <WorkspaceLayout
        title={t("team:members.pageTitle")}
        headerActions={
          canInvite ? (
            <Button
              variant="outline"
              size="xs"
              onClick={() => setIsInviteOpen(true)}
              className="gap-1"
            >
              <UserPlus className="w-3 h-3" />
              {t("team:members.inviteMember")}
            </Button>
          ) : null
        }
      >
        <MembersTable
          workspaceId={workspaceId}
          users={workspace?.members ?? []}
          invitations={workspace?.invitations ?? []}
        />

        <InviteTeamMemberModal
          open={isInviteOpen}
          onClose={() => setIsInviteOpen(false)}
        />
      </WorkspaceLayout>
    </>
  );
}
