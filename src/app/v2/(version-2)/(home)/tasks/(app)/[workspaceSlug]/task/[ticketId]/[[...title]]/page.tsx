"use client";

import { Link, redirect, useParams } from "../../../../../_lib/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { RouteGuard } from "../../../../../_components/common/route-guard";
import PageTitle from "../../../../../_components/page-title";
import { Button } from "../../../../../_components/ui/button";
import getTaskByTicketId from "../../../../../_fetchers/task/get-task-by-ticket-id";
import {
  HttpError,
  handleUnauthorized,
  isUnauthorizedError,
} from "../../../../../_lib/http-error";

type TicketFailure = { failure: "ambiguous" | "notFound" };

// Short task links (`/<workspace>/task/<ticket>/<title?>`) open the task page; a ticket that
// can't be resolved shows why.
async function resolveTicket(
  ticketId: string,
  workspaceSlug: string,
): Promise<TicketFailure | undefined> {
  let task: Awaited<ReturnType<typeof getTaskByTicketId>>;
  try {
    task = await getTaskByTicketId(ticketId, workspaceSlug);
  } catch (error) {
    if (isUnauthorizedError(error)) {
      handleUnauthorized();
      return;
    }
    if (!(error instanceof HttpError)) throw error;
    if (error.status === 409) return { failure: "ambiguous" };
    if (error.status === 400 || error.status === 404) {
      return { failure: "notFound" };
    }
    throw error;
  }

  throw redirect({
    to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
    params: {
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task.id,
    },
    replace: true,
  });
}

export default function TicketPage() {
  const { ticketId, workspaceSlug } = useParams();
  const [result, setResult] = useState<TicketFailure | undefined>();
  return (
    <RouteGuard
      runKey={`${workspaceSlug}/${ticketId}`}
      check={async () => setResult(await resolveTicket(ticketId, workspaceSlug))}
    >
      <TicketFailureView result={result} />
    </RouteGuard>
  );
}

function TicketFailureView({ result }: { result: TicketFailure | undefined }) {
  const { t } = useTranslation();
  const { ticketId } = useParams();

  if (!result) return null;

  const isAmbiguous = result.failure === "ambiguous";
  const title = isAmbiguous
    ? t("tasks:common.ticketAmbiguous")
    : t("tasks:common.taskNotFound");

  return (
    <>
      <PageTitle title={title} />
      <div className="flex min-h-svh w-full flex-col items-center justify-center gap-4 bg-background px-4 py-12 text-center">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="text-muted-foreground max-w-md">
          {isAmbiguous
            ? t("tasks:common.ticketAmbiguousDescription", { ticketId })
            : t("tasks:common.ticketNotFoundDescription", { ticketId })}
        </p>
        <Button variant="outline" render={<Link to="/dashboard" />}>
          {t("workspace:search.backToDashboard")}
        </Button>
      </div>
    </>
  );
}
