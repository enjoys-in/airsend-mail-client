"use client"

import { Lock } from "lucide-react"
import { EmptyState, PageShell, Section } from "@/components/h-panel/kit"
import { SUPER_ADMIN_EMAIL } from "@/lib/data"
import { useAppSelector } from "@/store/hooks"

/**
 * /h-panel/sp/*: the super admin's pages (tenants, IMAP server). The API refuses everyone else (requireSuperAdmin);
 * this only keeps other admins from seeing an empty page. Until the session is loaded the page renders as usual.
 */
export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const email = useAppSelector((state) => state.admin.user?.email)
  if (email && email.trim().toLowerCase() !== SUPER_ADMIN_EMAIL) {
    return (
      <PageShell>
        <Section flush>
          <EmptyState icon={Lock} title="Super admin only" description="These pages are for the AirSend super admin." />
        </Section>
      </PageShell>
    )
  }
  return <>{children}</>
}
