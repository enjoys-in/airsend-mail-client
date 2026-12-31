import { TenantDetail } from "../_components/TenantDetail"

/** Super admin only: one tenant, its domains, mailboxes and organizations. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <TenantDetail id={id} />
}
