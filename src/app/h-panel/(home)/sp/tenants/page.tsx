import { TenantsList } from "./_components/TenantsList"

/** Super admin only: every tenant, its status, plan, domains and mailboxes. */
export default function Page() {
  return <TenantsList />
}
