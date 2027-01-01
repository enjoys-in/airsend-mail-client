import { EditNotice } from "../_components/EditNotice"

/** Super admin only: change a notification (or a browser push not sent yet). */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <EditNotice id={id} />
}
