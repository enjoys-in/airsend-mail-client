"use client"

import { CachedApi } from "@/components/h-panel/cached-api"
import { FetchAllUsersRootObject } from "./_components/types"
import { UserManagement } from "./_components/displayAccounts"
import Loading from "./loading"

/** Mailboxes: shown from the IndexedDB cache at once, refreshed from the API in the background. */
export default function Page() {
  return (
    <CachedApi url="/api/v1/admin/users" loading={<Loading />}>
      {(users: FetchAllUsersRootObject[]) => <UserManagement users={users ?? []} />}
    </CachedApi>
  )
}
