import { useTranslation } from "react-i18next";
import PageTitle from "../../page-title";
import useAuth from "../../providers/auth-provider/hooks/use-auth";
import { AutosaveNote } from "../autosave-note";
import { DeleteAccountSection } from "./delete-account-section";
import { ProfileDetailsSection } from "./profile-details-section";
import { useProfileNameAutosave } from "./use-profile-name-autosave";
import { SettingsPage } from "../settings-page";
import useManagedProfileFields from "../../../_hooks/queries/user/use-managed-profile-fields";

export function ProfilePage() {
  const { t } = useTranslation();
  const { user, refetchUser } = useAuth();
  const form = useProfileNameAutosave({ name: user?.name, refetchUser });
  const managedFields = useManagedProfileFields();

  return (
    <>
      <PageTitle title={t("settings:informationPage.pageTitle")} />
      <SettingsPage
        title={t("settings:informationPage.title")}
        description={t("settings:informationPage.subtitle")}
        actions={<AutosaveNote />}
      >
        <ProfileDetailsSection
          form={form}
          user={user ?? undefined}
          refetchUser={refetchUser}
          managedFields={managedFields}
        />
        <DeleteAccountSection email={user?.email} />
      </SettingsPage>
    </>
  );
}
