import { ArrowUpRight, LayoutTemplate, Megaphone, Server } from "lucide-react"
import { PageHeader, Panel, Section } from "@/components/h-panel/kit"

const NOTIFUSE_URL = "https://www.notifuse.com"
const NOTIFUSE_DOCS = "https://docs.notifuse.com"
const NOTIFUSE_GITHUB = "https://github.com/Notifuse/notifuse"

const FEATURES = [
  { icon: LayoutTemplate, title: "Email templates", text: "A drag-and-drop builder for templates you reuse in every send." },
  { icon: Megaphone, title: "Campaigns and newsletters", text: "Contact lists, broadcasts, transactional mail and sign-up flows." },
  { icon: Server, title: "Several SMTP providers", text: "Amazon SES, Mailgun, Postmark, SendGrid, SparkPost, Mailjet or any SMTP server, with your own accounts." },
]

/**
 * Templates, campaigns and extra SMTP providers are not part of AirSend: this page sends tenants who want them to
 * Notifuse (open source; cloud or self-hosted) and says how to send through their AirSend mailbox from there.
 */
export default function EmailToolsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Templates & SMTP providers"
        description="AirSend runs your mailboxes and their mail. For email templates, campaigns and sending through other providers, use Notifuse."
        actions={
          <a
            href={NOTIFUSE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Open Notifuse <ArrowUpRight className="h-4 w-4" />
          </a>
        }
      />

      <Section title="What Notifuse gives you" description="Open source: use their cloud or host it yourself." flush>
        <div className="grid gap-3 p-5 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <Panel key={title} className="p-4">
              <Icon className="h-4 w-4 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">{title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{text}</p>
            </Panel>
          ))}
        </div>
      </Section>

      <Section title="Send from Notifuse with your AirSend mailbox" description="In Notifuse, add an email provider of type SMTP with these settings.">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[160px_1fr]">
          <dt className="text-muted-foreground">Host</dt>
          <dd className="font-mono">mail.enjoys.in</dd>
          <dt className="text-muted-foreground">Port</dt>
          <dd className="font-mono">587 (STARTTLS)</dd>
          <dt className="text-muted-foreground">Username</dt>
          <dd>The mailbox address, for example news@yourdomain.com</dd>
          <dt className="text-muted-foreground">Password</dt>
          <dd>That mailbox&apos;s password</dd>
        </dl>
        <p className="mt-4 text-xs text-muted-foreground">
          Mail sent this way counts toward that mailbox&apos;s sending limits. For large newsletters, a provider such as Amazon SES is the better fit.
        </p>
        <div className="mt-4 flex flex-wrap gap-4 text-sm">
          <a href={NOTIFUSE_DOCS} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground">
            Notifuse documentation <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          <a href={NOTIFUSE_GITHUB} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground">
            Source on GitHub <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </Section>
    </div>
  )
}
