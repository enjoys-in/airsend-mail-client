"use client";

import { useValidatedSearch } from "../../../../../_lib/navigation";
import { useTranslation } from "react-i18next";
import { ImportFlow } from "../../../../../_components/import/import-flow";
import { ImportNotAllowed } from "../../../../../_components/import/import-not-allowed";
import {
  type ImportSourceId,
  isImportSourceId,
} from "../../../../../_components/import/import-source-definitions";
import PageTitle from "../../../../../_components/page-title";
import { Spinner } from "../../../../../_components/ui/spinner";
import useActiveWorkspace from "../../../../../_hooks/queries/workspace/use-active-workspace";
import { useCanImport } from "../../../../../_hooks/use-can-import";

type ImportSearch = {
  source?: ImportSourceId;
  run?: string;
};

const validateSearch = (search: Record<string, unknown>): ImportSearch => ({
  source: isImportSourceId(search.source) ? search.source : undefined,
  run:
    typeof search.run === "string" && search.run.length > 0
      ? search.run
      : undefined,
});

export default function RouteComponent() {
  const { t } = useTranslation();
  const { source, run } = useValidatedSearch(validateSearch);
  const { data: workspace } = useActiveWorkspace();
  const { canImport, isCheckingPermissions } = useCanImport();

  return (
    <>
      <PageTitle title={t("settings:workspaceImport.pageTitle")} />
      {!workspace || isCheckingPermissions ? (
        <div className="flex h-40 items-center justify-center">
          <Spinner />
        </div>
      ) : canImport ? (
        <ImportFlow
          source={source}
          runId={run}
          workspaceId={workspace.id}
          workspaceName={workspace.name}
        />
      ) : (
        <ImportNotAllowed />
      )}
    </>
  );
}
