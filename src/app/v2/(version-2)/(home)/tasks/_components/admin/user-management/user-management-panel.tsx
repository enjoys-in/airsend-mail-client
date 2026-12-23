import { UserPlusIcon, UsersRoundIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { DirectoryErrorRow } from "@tasks/_components/admin/directory/directory-error-row";
import { DirectoryHeading } from "@tasks/_components/admin/directory/directory-heading";
import { DirectoryPagination } from "@tasks/_components/admin/directory/directory-pagination";
import { DirectorySearchInput } from "@tasks/_components/admin/directory/directory-search-input";
import { DirectorySkeletonRows } from "@tasks/_components/admin/directory/directory-skeleton-rows";
import { getPageCount } from "@tasks/_components/admin/directory/get-page-count";
import { useDirectoryPaging } from "@tasks/_components/admin/directory/use-directory-paging";
import { UserSecurityDialog } from "@tasks/_components/admin/user-security/user-security-dialog";
import useAuth from "@tasks/_components/providers/auth-provider/hooks/use-auth";
import { SettingsCard } from "@tasks/_components/settings/settings-card";
import { SettingsEmpty } from "@tasks/_components/settings/settings-empty";
import { SettingsPage } from "@tasks/_components/settings/settings-page";
import { SettingsSection } from "@tasks/_components/settings/settings-section";
import { Button } from "@tasks/_components/ui/button";
import useAdminUsers, {
  ADMIN_USERS_PAGE_SIZE,
  ADMIN_USERS_SEARCH_MAX_LENGTH,
  type AdminUser,
} from "@tasks/_hooks/queries/admin/use-admin-users";
import useAdminAccess from "@tasks/_hooks/queries/admin/use-admin-access";
import useAdminRoles from "@tasks/_hooks/queries/admin/use-admin-roles";
import useGetConfig from "@tasks/_hooks/queries/config/use-get-config";
import { canManageUser } from "./can-manage-user";
import { AIRSEND_CREATE_ACCOUNT_HREF } from "./airsend-accounts";
import { EditUserDialog } from "./edit-user-dialog";
import type { PendingUserAction } from "./pending-user-action";
import { UserConfirmDialog } from "./user-confirm-dialog";
import { UserDirectoryHead } from "./user-directory-head";
import { UserDirectoryFilters } from "./user-directory-filters";
import { UserDirectoryRow } from "./user-directory-row";
import {
  hasUserFilters,
  NO_USER_FILTERS,
  toAdminUserFilters,
  type UserFilterValues,
} from "./user-filters";

type UserManagementPanelProps = {
  /** Opens the directory filtered to one role, e.g. from the roles page. */
  initialRole?: string;
};

function UserManagementPanel({ initialRole }: UserManagementPanelProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const { search, setSearch, debouncedSearch, page, setPage } =
    useDirectoryPaging();
  const { data: config } = useGetConfig();
  const { permissions } = useAdminAccess();
  const { data: roles = [] } = useAdminRoles();
  const [filters, setFilters] = useState<UserFilterValues>({
    ...NO_USER_FILTERS,
    role: initialRole ?? "",
  });
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [securityUser, setSecurityUser] = useState<AdminUser | null>(null);
  const [isSecurityOpen, setIsSecurityOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingUserAction | null>(
    null,
  );

  const { data, isLoading, isFetching, isError, refetch } = useAdminUsers(
    debouncedSearch,
    page,
    toAdminUserFilters(filters),
  );

  const total = data?.total ?? 0;
  const pageCount = getPageCount(total, ADMIN_USERS_PAGE_SIZE);
  const users = data?.users ?? [];
  const isSearchActive =
    debouncedSearch.trim().length > 0 || hasUserFilters(filters);
  const hasError = !isLoading && isError;
  const isEmpty = !isLoading && !isError && users.length === 0;
  const countLabel = !data
    ? undefined
    : isSearchActive
      ? t("settings:adminUsers.searchCount", { count: total })
      : total;

  if (data && page >= pageCount) {
    setPage(pageCount - 1);
  }

  const changeFilters = (next: UserFilterValues) => {
    setFilters(next);
    setPage(0);
  };

  return (
    <SettingsPage
      title={t("settings:adminUsers.title")}
      description={t("settings:adminUsers.subtitle")}
      actions={
        permissions.includes("users:create") ? (
          // AirSend owns accounts: new users are created in its account admin
          <Button
            type="button"
            size="sm"
            onClick={() => router.push(AIRSEND_CREATE_ACCOUNT_HREF)}
          >
            <UserPlusIcon aria-hidden="true" />
            {t("settings:adminUsers.create.open")}
          </Button>
        ) : null
      }
    >
      <SettingsSection
        title={
          <DirectoryHeading
            title={t("settings:adminUsers.directoryTitle")}
            count={countLabel}
            refreshingLabel={
              isFetching && !isLoading
                ? t("settings:adminUsers.refreshing")
                : undefined
            }
          />
        }
        action={
          <DirectorySearchInput
            value={search}
            onValueChange={setSearch}
            maxLength={ADMIN_USERS_SEARCH_MAX_LENGTH}
            placeholder={t("settings:adminUsers.searchPlaceholder")}
            label={t("settings:adminUsers.searchLabel")}
          />
        }
      >
        <UserDirectoryFilters
          values={filters}
          roles={roles}
          onChange={changeFilters}
        />
        <SettingsCard>
          {hasError ? (
            <DirectoryErrorRow
              message={t("settings:adminUsers.loadError")}
              retryLabel={t("settings:adminUsers.retry")}
              onRetry={() => refetch()}
            />
          ) : isEmpty ? (
            <SettingsEmpty
              icon={<UsersRoundIcon />}
              title={t("settings:adminUsers.emptyTitle")}
              description={t("settings:adminUsers.emptyDescription")}
              action={
                search || hasUserFilters(filters) ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSearch("");
                      changeFilters(NO_USER_FILTERS);
                    }}
                  >
                    {t("settings:adminUsers.clearSearch")}
                  </Button>
                ) : null
              }
            />
          ) : (
            <div
              role="table"
              aria-label={t("settings:adminUsers.directoryTitle")}
              className="divide-y divide-border"
            >
              <UserDirectoryHead />
              {isLoading ? (
                <DirectorySkeletonRows withAvatar />
              ) : (
                users.map((user) => (
                  <UserDirectoryRow
                    key={user.id}
                    user={user}
                    isSelf={user.id === currentUser?.id}
                    canSendPasswordReset={config?.disableLoginForm !== true}
                    permissions={permissions}
                    canManage={canManageUser(user.role, roles, permissions)}
                    onEdit={() => setEditingUser(user)}
                    onOpenSecurity={() => {
                      setSecurityUser(user);
                      setIsSecurityOpen(true);
                    }}
                    onAction={(type) => setPendingAction({ type, user })}
                  />
                ))
              )}
            </div>
          )}
          {!isLoading && !isError && !isEmpty ? (
            <DirectoryPagination
              page={page}
              pageCount={pageCount}
              disabled={isFetching}
              onPageChange={setPage}
              label={t("settings:adminUsers.pagination", {
                current: page + 1,
                total: pageCount,
              })}
              previousLabel={t("settings:adminUsers.previous")}
              nextLabel={t("settings:adminUsers.next")}
            />
          ) : null}
        </SettingsCard>
      </SettingsSection>

      <EditUserDialog
        user={editingUser}
        currentUserId={currentUser?.id}
        onClose={() => setEditingUser(null)}
      />

      <UserSecurityDialog
        user={securityUser}
        isSelf={securityUser?.id === currentUser?.id}
        open={isSecurityOpen}
        onOpenChange={setIsSecurityOpen}
      />

      <UserConfirmDialog
        action={pendingAction}
        onClose={() => setPendingAction(null)}
      />
    </SettingsPage>
  );
}

export default UserManagementPanel;
