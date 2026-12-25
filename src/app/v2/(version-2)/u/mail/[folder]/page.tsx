import { redirect } from "next/navigation"
import ClientMailCard from "./_components/ClientMailCard"
import { canonicalFolderRoute } from "@/lib/mail/mailbox-aliases"

type Params = Promise<{ folder: string }>
type SearchParams = Promise<Record<string, string | string[] | undefined>>

export default async function EmailInterface({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  // /v2/u/mail/trash is the Trash mailbox (deleted), /v2/u/mail/junk is Spam: one view, one cache, per mailbox
  const { folder } = await params
  const canonical = canonicalFolderRoute(folder)
  if (canonical) redirect(`/v2/u/mail/${canonical}${queryString(await searchParams)}`)
  return <ClientMailCard />
}

function queryString(search: Record<string, string | string[] | undefined>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(search ?? {})) {
    for (const one of Array.isArray(v) ? v : v === undefined ? [] : [v]) q.append(k, one)
  }
  const s = q.toString()
  return s ? `?${s}` : ""
}
