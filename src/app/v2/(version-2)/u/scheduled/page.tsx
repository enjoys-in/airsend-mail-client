import { ScheduledMailsView } from "./_components/ScheduledMailsView";

/** Mail waiting to be sent at its scheduled time (a view of its own, not a mail folder). */
export default function ScheduledPage() {
  return <ScheduledMailsView />;
}
