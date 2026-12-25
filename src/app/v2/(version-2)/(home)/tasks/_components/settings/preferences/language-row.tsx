import {
  type AppLocale,
  defaultLocale,
  supportedLocales,
} from "../../../_i18n/resources";
import { useTranslation } from "react-i18next";
import { ManagedProfileNote } from "../managed-profile-note";
import { SettingsRow } from "../settings-row";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import useManagedProfileFields from "../../../_hooks/queries/user/use-managed-profile-fields";
import { useLocale } from "../../../_hooks/use-locale";
import { getLocaleLabel } from "../../../_lib/i18n/get-locale-label";

export function LanguageRow() {
  const { t } = useTranslation();
  const { locale, setLocale } = useLocale();
  const isManaged = useManagedProfileFields().includes("locale");
  const selectedLocale: AppLocale = locale ?? defaultLocale;

  return (
    <SettingsRow
      stack
      title={t("settings:preferencesPage.language")}
      description={isManaged ? <ManagedProfileNote /> : undefined}
    >
      <Select
        value={selectedLocale}
        disabled={isManaged}
        onValueChange={(value) => {
          if (value) {
            void setLocale(value as AppLocale);
          }
        }}
      >
        <SelectTrigger
          size="sm"
          className="sm:w-48"
          aria-label={t("settings:preferencesPage.language")}
        >
          <SelectValue
            placeholder={t("settings:preferencesPage.selectLanguage")}
          >
            {getLocaleLabel(selectedLocale)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {supportedLocales.map((supportedLocale) => (
            <SelectItem key={supportedLocale} value={supportedLocale}>
              {getLocaleLabel(supportedLocale)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SettingsRow>
  );
}
