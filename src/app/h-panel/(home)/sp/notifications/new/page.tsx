import { NoticeEditor } from "../_components/NoticeEditor"

/** Super admin only: write a notification (in the webmail and h-panel) or a browser push. */
export default function Page() {
  return <NoticeEditor notice={null} />
}
