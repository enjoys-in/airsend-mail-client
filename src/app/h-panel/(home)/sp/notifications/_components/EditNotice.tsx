"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { Lock, Megaphone, SearchX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState, PageHeader, PageShell, Panel, RowsSkeleton, Section } from "@/components/h-panel/kit"
import { noticesAdminApi, NoticeApiError, type NoticeAdmin } from "../_lib/api"
import { NOTICES_HREF, NoticeEditor } from "./NoticeEditor"

/** /h-panel/sp/notifications/[id]: loads the notification, then its editor. A sent broadcast can't be changed. */
export function EditNotice({ id }: { id: string }) {
  const [notice, setNotice] = useState<NoticeAdmin | null>(null)
  const [failure, setFailure] = useState<{ status: number; message: string } | null>(null)

  const load = useCallback(async () => {
    setFailure(null)
    try {
      setNotice(await noticesAdminApi.get(id))
    } catch (e) {
      setFailure({ status: e instanceof NoticeApiError ? e.status : 0, message: e instanceof Error ? e.message : "Could not load the notification" })
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const back = (
    <Button variant="outline" size="sm" asChild>
      <Link href={NOTICES_HREF}>Back to notifications</Link>
    </Button>
  )

  const frame = (body: React.ReactNode) => (
    <PageShell>
      <PageHeader back={{ href: NOTICES_HREF, label: "Notifications" }} title="Edit notification" />
      {body}
    </PageShell>
  )

  if (failure) {
    return frame(
      <Section flush>
        {failure.status === 403 ? (
          <EmptyState icon={Lock} title="Super admin only" description="Only the AirSend super admin sends notifications." />
        ) : failure.status === 404 ? (
          <EmptyState icon={SearchX} title="Notification not found" description="It was deleted, or the link is wrong." action={back} />
        ) : (
          <EmptyState icon={Megaphone} title="Could not load the notification" description={failure.message}
            action={<Button variant="outline" size="sm" onClick={() => void load()}>Try again</Button>} />
        )}
      </Section>,
    )
  }
  if (!notice) return frame(<Panel><RowsSkeleton rows={6} /></Panel>)
  if (notice.kind === "broadcast" && notice.status !== "scheduled") {
    return frame(
      <Section flush>
        <EmptyState
          icon={Megaphone}
          title={notice.status === "sent" ? "This browser push was sent" : "This browser push was cancelled"}
          description="It can't be changed. Write a new one instead."
          action={back}
        />
      </Section>,
    )
  }
  return <NoticeEditor key={notice.id} notice={notice} />
}
