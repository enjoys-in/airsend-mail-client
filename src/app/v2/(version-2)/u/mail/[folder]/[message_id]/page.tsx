import React from 'react'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { canonicalFolderRoute } from '@/lib/mail/mailbox-aliases'
import { privateMetadata } from '@/lib/meta/MetaTags'
import { formatMailFolderTitle } from '../../../../../_lib/v2-titles'
import { MailDisplay } from './_components/display-body'
import ClientDisplay from './_components/client-display'
import MailBody from './_components/decoding-component'

export async function generateMetadata({ params }: { params: Promise<{ folder: string }> }): Promise<Metadata> {
  const { folder } = await params
  return privateMetadata(formatMailFolderTitle(folder))
}

const page = async ({ params }: any) => {
  const { folder, message_id } = await params
  // A mail opened under an alias path (/v2/u/mail/trash/…) is shown under its mailbox's own path
  const canonical = canonicalFolderRoute(folder)
  if (canonical) redirect(`/v2/u/mail/${canonical}/${encodeURIComponent(decoded(String(message_id)))}`)

  return (
    <div
      className="flex-1 md:flex-none flex flex-col overflow-auto"
      style={{ height: "calc(100dvh - 80px)" }}
    >
      <ClientDisplay folder={folder} message_id={message_id} />

      <MailDisplay folder={folder} message_id={message_id} >
        {/* Client side: the local cache is checked before the network */}
        <MailBody key={message_id} folder={folder} message_id={message_id} />
      </MailDisplay>
    </div>

  )
}

export default page

/** A route segment as typed (Next may hand it over still escaped); a malformed escape is kept as it is. */
function decoded(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}
