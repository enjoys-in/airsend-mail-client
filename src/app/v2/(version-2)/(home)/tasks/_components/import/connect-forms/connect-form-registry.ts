import type { ComponentType } from "react";
import type { ConnectFormProps } from "./connect-form-props";
import { JiraConnectForm } from "./jira-connect-form";
import { KaneoConnectForm } from "./kaneo-connect-form";
import { LinearConnectForm } from "./linear-connect-form";
import { PlaneConnectForm } from "./plane-connect-form";
import { PlankaConnectForm } from "./planka-connect-form";
import { TrelloConnectForm } from "./trello-connect-form";
import type { ImportSourceId } from "../import-source-definitions";

export const CONNECT_FORMS: Record<
  ImportSourceId,
  ComponentType<ConnectFormProps>
> = {
  linear: LinearConnectForm,
  jira: JiraConnectForm,
  trello: TrelloConnectForm,
  plane: PlaneConnectForm,
  planka: PlankaConnectForm,
  airsend: KaneoConnectForm,
};
