"use client"

import { PageHeader, PageShell } from "@/components/h-panel/kit"
import { GroupForm } from "../_components/GroupForm"

/** Create a distribution group. */
export default function Page() {
  return (
    <PageShell>
      <PageHeader
        back={{ href: "/h-panel/org/groups", label: "Groups" }}
        title="New group"
        description="Mail sent to the group goes to each member's own mailbox. Members only see the group address."
      />
      <GroupForm />
    </PageShell>
  )
}
