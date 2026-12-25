"use client";

import { useTranslation } from "react-i18next";
import PageTitle from "../../../../../_components/page-title";
import { NotificationSettings } from "../../../../../_components/settings/notifications/notification-settings";
import { SettingsPage } from "../../../../../_components/settings/settings-page";


export default function RouteComponent() {
  const { t } = useTranslation();

  return (
    <>
      <PageTitle title={t("settings:notificationsPage.pageTitle")} />
      <SettingsPage
        title={t("settings:notificationsPage.title")}
        description={t("settings:notificationsPage.subtitle")}
      >
        <NotificationSettings />
      </SettingsPage>
    </>
  );
}
