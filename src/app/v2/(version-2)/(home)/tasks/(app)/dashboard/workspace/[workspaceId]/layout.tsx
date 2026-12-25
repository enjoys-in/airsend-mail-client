"use client";

import type { ReactNode } from "react";
import { useParams } from "@tasks/_lib/navigation";
import Layout from "@tasks/_components/common/layout";
import WorkspaceArchived from "@tasks/_components/common/workspace-archived";
import useWorkspaceArchived from "@tasks/_hooks/queries/workspace/use-workspace-archived";

export default function RouteComponent({ children }: { children: ReactNode }) {
  const { workspaceId } = useParams();
  const isArchived = useWorkspaceArchived(workspaceId);

  if (isArchived) return <WorkspaceArchived />;

  return (
    <Layout>
      {children}
    </Layout>
  );
}
