import React from 'react'
import { MailDisplay } from './_components/display-body'
import ClientDisplay from './_components/client-display'
import MailBody from './_components/decoding-component'

const page = async ({ params }: any) => {
  const { folder, message_id } = await params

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