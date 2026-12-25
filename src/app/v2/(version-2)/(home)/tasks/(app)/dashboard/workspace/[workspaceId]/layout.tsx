"use client";

import type { ReactNode } from "react";
import { useParams } from "../../../../_lib/navigation";
import Layout from "../../../../_components/common/layout";
import WorkspaceArchived from "../../../../_components/common/workspace-archived";
import useWorkspaceArchived from "../../../../_hooks/queries/workspace/use-workspace-archived";
import { useRememberWorkspace } from "../../../../_hooks/use-remember-workspace";

export default function RouteComponent({ children }: { children: ReactNode }) {
  const { workspaceId } = useParams();
  const isArchived = useWorkspaceArchived(workspaceId);
  useRememberWorkspace(workspaceId);

  if (isArchived) return <WorkspaceArchived />;

  return (
    <Layout>
      {children}
    </Layout>
  );
}
