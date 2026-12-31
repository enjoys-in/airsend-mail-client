import { GroupEditor } from "../_components/GroupEditor"

/** One distribution group: edit it and see who it delivers to. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <GroupEditor id={id} />
}
