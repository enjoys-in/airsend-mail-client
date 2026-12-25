"use client";

import { useTranslation } from "react-i18next";
import WebhooksPanel from "../../../../../_components/admin/webhooks/webhooks-panel";
import PageTitle from "../../../../../_components/page-title";

export default function RouteComponent() {
  const { t } = useTranslation();
  return (
    <>
      <PageTitle title={t("settings:adminWebhooks.title")} />
      <WebhooksPanel />
    </>
  );
}
