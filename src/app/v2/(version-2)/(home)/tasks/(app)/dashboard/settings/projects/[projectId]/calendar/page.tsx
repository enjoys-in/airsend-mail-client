"use client";

import { useParams } from "../../../../../../_lib/navigation";
import { useTranslation } from "react-i18next";
import PageTitle from "../../../../../../_components/page-title";
import { CalendarFeedSettings } from "../../../../../../_components/project/calendar-feeds/calendar-feed-settings";


export default function CalendarSettings() {
  const { t } = useTranslation();
  const { projectId } = useParams();

  return (
    <>
      <PageTitle title={t("settings:calendarFeeds.title")} />
      <CalendarFeedSettings key={projectId} projectId={projectId} />
    </>
  );
}
