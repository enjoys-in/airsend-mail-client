import { useTranslation } from "react-i18next";
import { DefaultViewRow } from "./default-view-row";
import { LanguageRow } from "./language-row";
import { PreferenceSwitchRow } from "./preference-switch-row";
import { PriorityIconsRow } from "./priority-icons-row";
import { WeekStartRow } from "./week-start-row";
import { SettingsCard } from "../settings-card";
import { SettingsSection } from "../settings-section";
import { useUserPreferencesStore } from "../../../_store/user-preferences";

export function GeneralPreferencesSection() {
  const { t } = useTranslation();
  const showProjectBackgrounds = useUserPreferencesStore(
    (state) => state.showProjectBackgrounds,
  );
  const setShowProjectBackgrounds = useUserPreferencesStore(
    (state) => state.setShowProjectBackgrounds,
  );
  const sidebarDefaultOpen = useUserPreferencesStore(
    (state) => state.sidebarDefaultOpen,
  );
  const setSidebarDefaultOpen = useUserPreferencesStore(
    (state) => state.setSidebarDefaultOpen,
  );

  return (
    <SettingsSection title={t("settings:preferencesPage.appearanceTitle")}>
      <SettingsCard>
        <LanguageRow />
        <WeekStartRow />
        <DefaultViewRow />
        <PriorityIconsRow />
        <PreferenceSwitchRow
          title={t("settings:preferencesPage.projectBackgrounds")}
          description={t(
            "settings:preferencesPage.projectBackgroundsDescription",
          )}
          checked={showProjectBackgrounds}
          onCheckedChange={setShowProjectBackgrounds}
        />
        <PreferenceSwitchRow
          title={t("settings:preferencesPage.sidebarDefault")}
          description={t("settings:preferencesPage.sidebarDefaultDescription")}
          checked={sidebarDefaultOpen}
          onCheckedChange={setSidebarDefaultOpen}
        />
      </SettingsCard>
    </SettingsSection>
  );
}
