import { KeyRoundIcon, LockIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiKeyCreatedDialog } from "./api-key-created-dialog";
import type { ApiKeyItem } from "./api-key-item";
import { ApiKeyRow } from "./api-key-row";
import { CreateApiKeyDialog } from "./create-api-key-dialog";
import { DeleteApiKeyDialog } from "./delete-api-key-dialog";
import { SettingsCard } from "../settings-card";
import { SettingsEmpty } from "../settings-empty";
import { SettingsNote } from "../settings-note";
import { SettingsPage } from "../settings-page";
import { SettingsRowsSkeleton } from "../settings-rows-skeleton";
import { SettingsSection } from "../settings-section";
import { Button } from "../../ui/button";
import useGetApiKeys from "../../../_hooks/queries/use-get-api-keys";

export function ApiKeysSettings() {
  const { t } = useTranslation();
  const apiKeysQuery = useGetApiKeys();
  const apiKeys = apiKeysQuery.data ?? [];
  const [createOpen, setCreateOpen] = useState(false);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingKey, setDeletingKey] = useState<ApiKeyItem | null>(null);

  const openDeleteDialog = (apiKey: ApiKeyItem) => {
    setDeletingKey(apiKey);
    setDeleteOpen(true);
  };

  const newKeyButton = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => setCreateOpen(true)}
    >
      <PlusIcon aria-hidden="true" />
      {t("settings:developerPage.newKey")}
    </Button>
  );

  const renderKeys = () => {
    if (apiKeysQuery.isPending) {
      return <SettingsRowsSkeleton rows={2} withDescription />;
    }
    if (apiKeysQuery.isError) {
      return (
        <p
          role="alert"
          className="px-4 py-3.5 text-destructive-foreground text-sm"
        >
          {t("settings:developerPage.loadError")}
        </p>
      );
    }
    if (apiKeys.length === 0) {
      return (
        <SettingsEmpty
          icon={<KeyRoundIcon />}
          title={t("settings:developerPage.emptyTitle")}
          description={t("settings:developerPage.emptyDescription")}
          action={newKeyButton}
        />
      );
    }
    return apiKeys.map((apiKey) => (
      <ApiKeyRow key={apiKey.id} apiKey={apiKey} onDelete={openDeleteDialog} />
    ));
  };

  return (
    <>
      <SettingsPage
        title={t("settings:developerPage.title")}
        description={t("settings:developerPage.subtitle")}
        actions={newKeyButton}
      >
        <SettingsSection title={t("settings:developerPage.keysTitle")}>
          <SettingsCard>{renderKeys()}</SettingsCard>
          <SettingsNote icon={LockIcon}>
            {t("settings:developerPage.keysNote")}
          </SettingsNote>
        </SettingsSection>
      </SettingsPage>

      <CreateApiKeyDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSuccess={(data) => setCreatedKey(data.key)}
      />
      {createdKey ? (
        <ApiKeyCreatedDialog
          apiKey={createdKey}
          open
          onClose={() => setCreatedKey(null)}
        />
      ) : null}
      <DeleteApiKeyDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        apiKey={deletingKey}
      />
    </>
  );
}
