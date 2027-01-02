import { pageMetadata } from "@/lib/meta/MetaTags";
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Info, Send, ShieldCheck } from "lucide-react"
import { AppleProfileForSignedIn } from "@/components/mail-apps/apple-profile"

export const metadata = pageMetadata("docs/imap-smtp");

export default function ImapSmtpDocs() {
  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <h1 className="text-3xl font-bold text-neutral-900 dark:text-neutral-100">
          IMAP & SMTP Setup
        </h1>
        <p className="text-neutral-600 dark:text-neutral-400 text-lg">
          Connect your Airsend mailbox to any email client using IMAP for receiving and SMTP for sending.
          Use these settings to configure Thunderbird, Outlook, Apple Mail, or any standard email client.
        </p>
        <p className="text-neutral-600 dark:text-neutral-400">
          First turn on <strong>Enable IMAP access</strong> in <strong>Settings → IMAP/SMTP</strong>: it starts off for
          every mailbox. <strong>Enable SMTP submission</strong> is on unless you turn it off. AirSend doesn&apos;t offer POP3.
        </p>
      </div>

      {/* IMAP */}
      <section id="imap" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">IMAP Configuration</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          IMAP (Internet Message Access Protocol) allows you to access and manage your emails from multiple devices.
          Emails stay on the server and are synced across all connected clients.
        </p>

        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-3">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Incoming Mail Server (IMAP)</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-44">Setting</TableHead>
                  <TableHead>Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">Protocol</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">IMAP</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Server / Hostname</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">mail.enjoys.in</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Port</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">993</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Encryption</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">SSL/TLS</code>
                      <Badge className="bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">Required</Badge>
                    </div>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Authentication</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">Normal password</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Username</TableCell>
                  <TableCell>Your full email address (e.g., <code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">you@yourdomain.com</code>)</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Password</TableCell>
                  <TableCell>Your mailbox password (app passwords only work for calendar apps)</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Alert>
          <ShieldCheck className="h-4 w-4" />
          <AlertTitle>SSL/TLS Required</AlertTitle>
          <AlertDescription>
            Always use port <strong>993</strong> with SSL/TLS encryption. Port 143 isn&apos;t open to mail apps, and the
            server refuses to sign anyone in over a connection that isn&apos;t encrypted.
          </AlertDescription>
        </Alert>
      </section>

      {/* SMTP */}
      <section id="smtp" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">SMTP Configuration</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          SMTP (Simple Mail Transfer Protocol) is used to send outgoing emails from your email client through the Airsend mail server.
        </p>

        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-3">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Outgoing Mail Server (SMTP)</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-44">Setting</TableHead>
                  <TableHead>Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">Protocol</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">SMTP</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Server / Hostname</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">mail.enjoys.in</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Port</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">587</code>
                      <Badge className="bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">Recommended</Badge>
                    </div>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Encryption</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">STARTTLS</code>
                      <Badge className="bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">Required</Badge>
                    </div>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Authentication</TableCell>
                  <TableCell>
                    <code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">Normal password</code>, after
                    STARTTLS: the server refuses sign-in on a connection that isn&apos;t encrypted. Apps that sign in with AirSend
                    can use <code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">OAuth2</code> (XOAUTH2)
                    once you allow them to send mail over SMTP.
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Username</TableCell>
                  <TableCell>Your full email address (e.g., <code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">you@yourdomain.com</code>)</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Password</TableCell>
                  <TableCell>Your mailbox password (app passwords only work for calendar apps)</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-3">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Port Comparison</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Port</TableHead>
                  <TableHead>Encryption</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-mono font-medium">587</TableCell>
                  <TableCell>STARTTLS</TableCell>
                  <TableCell>Use this — the connection upgrades to TLS encryption</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-mono font-medium">465</TableCell>
                  <TableCell>SSL/TLS (implicit)</TableCell>
                  <TableCell>Not offered — choose 587 with STARTTLS instead</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-mono font-medium">25</TableCell>
                  <TableCell>None</TableCell>
                  <TableCell>Do not use — unencrypted, blocked by most ISPs for client submission</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Alert variant="destructive">
          <Info className="h-4 w-4" />
          <AlertTitle>Never Use Port 25</AlertTitle>
          <AlertDescription>
            Port 25 is intended for server-to-server relay, not client email submission. Most ISPs block outgoing
            connections on port 25. Always use port 587 with STARTTLS for sending from email clients.
          </AlertDescription>
        </Alert>
      </section>

      {/* Email Clients */}
      <section id="email-clients" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">Email Client Setup</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          Quick setup instructions for popular email clients. Use the IMAP and SMTP settings above when configuring each client.
        </p>

        <div className="space-y-4">
          <Card className="border-neutral-200 dark:border-neutral-800">
            <CardContent className="pt-6 space-y-3">
              <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Mozilla Thunderbird</h3>
              <ol className="list-decimal list-inside space-y-2 text-neutral-600 dark:text-neutral-400 text-sm">
                <li>Open Thunderbird and go to <strong>Account Settings → Account Actions → Add Mail Account</strong></li>
                <li>Enter your name, email address, and password</li>
                <li>Click <strong>Configure manually</strong></li>
                <li>Set incoming server: IMAP, <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">mail.enjoys.in</code>, port <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">993</code>, SSL/TLS</li>
                <li>Set outgoing server: SMTP, <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">mail.enjoys.in</code>, port <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">587</code>, STARTTLS</li>
                <li>Set username to your full email address for both</li>
                <li>Click <strong>Done</strong></li>
              </ol>
            </CardContent>
          </Card>

          <Card className="border-neutral-200 dark:border-neutral-800">
            <CardContent className="pt-6 space-y-3">
              <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Microsoft Outlook</h3>
              <ol className="list-decimal list-inside space-y-2 text-neutral-600 dark:text-neutral-400 text-sm">
                <li>Go to <strong>File → Add Account</strong></li>
                <li>Enter your email address and click <strong>Advanced options → Let me set up my account manually</strong></li>
                <li>Select <strong>IMAP</strong></li>
                <li>Enter incoming server: <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">mail.enjoys.in</code>, port <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">993</code>, encryption SSL/TLS</li>
                <li>Enter outgoing server: <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">mail.enjoys.in</code>, port <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">587</code>, encryption STARTTLS</li>
                <li>Enter your password and click <strong>Connect</strong></li>
              </ol>
            </CardContent>
          </Card>

          <Card className="border-neutral-200 dark:border-neutral-800">
            <CardContent className="pt-6 space-y-3">
              <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Apple Mail (macOS / iOS)</h3>
              <ol className="list-decimal list-inside space-y-2 text-neutral-600 dark:text-neutral-400 text-sm">
                <li>Go to <strong>System Settings → Internet Accounts → Add Other Account → Mail Account</strong></li>
                <li>Enter your name, email address, and password</li>
                <li>When prompted, select <strong>IMAP</strong> as the account type</li>
                <li>Set incoming mail server to <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">mail.enjoys.in</code></li>
                <li>Set outgoing mail server to <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">mail.enjoys.in</code></li>
                <li>Apple Mail will auto-configure ports and SSL — verify port 993 (IMAP) and 587 (SMTP) with STARTTLS</li>
              </ol>
              <AppleProfileForSignedIn />
            </CardContent>
          </Card>

          <Card className="border-neutral-200 dark:border-neutral-800">
            <CardContent className="pt-6 space-y-3">
              <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Gmail app (Android / iOS)</h3>
              <ol className="list-decimal list-inside space-y-2 text-neutral-600 dark:text-neutral-400 text-sm">
                <li>In the Gmail app, go to <strong>Settings → Add account → Other</strong> and enter your Airsend email address</li>
                <li>Choose <strong>Personal (IMAP)</strong> as the account type</li>
                <li>Incoming server: <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">mail.enjoys.in</code>, port <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">993</code>, SSL/TLS</li>
                <li>Outgoing server: <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">mail.enjoys.in</code>, port <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">587</code>, STARTTLS</li>
                <li>Enter your full email as username and your mailbox password</li>
              </ol>
              <p className="text-neutral-600 dark:text-neutral-400 text-sm">
                Gmail on the web can send as your Airsend address (<strong>Settings → Accounts and Import → Send mail as</strong>,
                with the SMTP settings above), but its <strong>Check mail from other accounts</strong> import uses POP3, which
                Airsend doesn&apos;t offer.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Folders, sub-folders and labels */}
      <section id="folders-labels" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">Folders, Sub-folders &amp; Labels</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          Your mail app shows the same folders and labels as webmail. Outlook&apos;s and Gmail&apos;s names for the system
          folders (<strong>Sent Items</strong>, <strong>Deleted Items</strong>, <strong>Junk Email</strong>,
          <strong> Trash</strong>) are AirSend&apos;s Sent, Deleted and Spam folders, not new folders.
        </p>

        <div className="space-y-4">
          <Card className="border-neutral-200 dark:border-neutral-800">
            <CardContent className="pt-6 space-y-3">
              <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Sub-folders</h3>
              <ul className="list-disc list-inside space-y-2 text-neutral-600 dark:text-neutral-400 text-sm">
                <li>A sub-folder shows under its parent: <strong>Projects</strong> inside <strong>Work</strong> is <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">Work/Projects</code></li>
                <li>Creating <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">Work/Reports</code> in your mail app makes a real sub-folder of Work, which webmail shows too</li>
                <li>As on the web, system folders (Inbox, Sent, Drafts, ...) can&apos;t have sub-folders, and a folder with sub-folders can&apos;t be deleted until they are gone</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="border-neutral-200 dark:border-neutral-800">
            <CardContent className="pt-6 space-y-3">
              <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Labels as folders</h3>
              <ul className="list-disc list-inside space-y-2 text-neutral-600 dark:text-neutral-400 text-sm">
                <li>Each label is a folder under <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">Labels/</code> (for example <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">Labels/Invoices</code>) holding every mail with that label</li>
                <li>Copying a mail into a label folder adds the label; deleting it from there removes only the label</li>
                <li>The mail itself stays in its folder: a label folder never holds a second copy</li>
                <li>Labels are created, renamed and deleted in webmail (<strong>Settings → Folders and labels</strong>), not in the mail app</li>
              </ul>
            </CardContent>
          </Card>
        </div>

        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Gmail-style labels and threads</AlertTitle>
          <AlertDescription>
            AirSend also speaks Gmail&apos;s IMAP extension (labels, message and thread IDs), so apps that understand Gmail
            accounts, such as Thunderbird, can show labels and conversations the way they do for Gmail.
          </AlertDescription>
        </Alert>
      </section>

      {/* Shared mailboxes */}
      <section id="shared-mailboxes" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">Shared Mailboxes</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          A mailbox someone shared with you shows in your own account in your mail app, under{" "}
          <code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">Shared/support@yourdomain.com/</code>,
          with nothing to set up. You can also add it as a separate IMAP account (below): you sign in with your own
          password, and the username names both the shared mailbox and you. <strong>Settings → IMAP/SMTP</strong> lists each
          mailbox shared with you with its username ready to copy. Mail can&apos;t be copied or moved between your mailbox
          and a shared one.
        </p>

        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-3">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Shared mailbox account (IMAP)</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-44">Setting</TableHead>
                  <TableHead>Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">Server / Port</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">mail.enjoys.in</code>, port <code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">993</code>, SSL/TLS (as for your own account)</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Username</TableCell>
                  <TableCell>
                    The shared mailbox&apos;s address, a <code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">*</code>, then your own address, for example 
                    <code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">support@yourdomain.com*you@yourdomain.com</code>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Password</TableCell>
                  <TableCell>Your own mailbox password (not the shared mailbox&apos;s)</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">IMAP access</TableCell>
                  <TableCell>Must be on for both accounts: yours and the shared mailbox&apos;s</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-3">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">What you can do</h3>
            <p className="text-neutral-600 dark:text-neutral-400 text-sm">
              Your mail app follows the share exactly as webmail does. Changes to a share (a new role, folders added or
              removed, access taken away) reach the mail app within about a minute.
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-44">Role</TableHead>
                  <TableHead>In your mail app</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">Read</TableCell>
                  <TableCell>Read mail and mark it read or unread. Anything else is refused (your app may say &quot;no permission&quot;)</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Manage / Send As</TableCell>
                  <TableCell>Change mail too: move, delete, flag and label it</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Folders</TableCell>
                  <TableCell>Creating, renaming and deleting folders needs Manage (or Send As) on the whole mailbox</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Some folders shared</TableCell>
                  <TableCell>Only those folders show, and no labels</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Alert>
          <Send className="h-4 w-4" />
          <AlertTitle>Sending as a shared mailbox</AlertTitle>
          <AlertDescription>
            With the Send As role, the same username and your own password also sign in to the outgoing server
            (<code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">mail.enjoys.in</code>, port 587, STARTTLS), and your
            app sends as the shared mailbox: its address, limits and Sent folder. SMTP must be on for your account and for
            the shared mailbox. Without Send As, the SMTP sign-in is refused (&quot;needs the Send As role&quot;), as sending
            is in webmail.
          </AlertDescription>
        </Alert>
      </section>

      {/* Quick Reference */}
      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">Quick Reference</h2>

        <Card className="border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/50">
          <CardContent className="pt-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <h3 className="font-semibold text-blue-800 dark:text-blue-300 mb-2">Incoming (IMAP)</h3>
                <div className="space-y-1 text-sm text-blue-700 dark:text-blue-400">
                  <p><strong>Server:</strong> mail.enjoys.in</p>
                  <p><strong>Port:</strong> 993</p>
                  <p><strong>Encryption:</strong> SSL/TLS</p>
                  <p><strong>Username:</strong> your full email</p>
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-blue-800 dark:text-blue-300 mb-2">Outgoing (SMTP)</h3>
                <div className="space-y-1 text-sm text-blue-700 dark:text-blue-400">
                  <p><strong>Server:</strong> mail.enjoys.in</p>
                  <p><strong>Port:</strong> 587</p>
                  <p><strong>Encryption:</strong> STARTTLS</p>
                  <p><strong>Username:</strong> your full email</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>Troubleshooting Connection Issues</AlertTitle>
        <AlertDescription>
          <ul className="list-disc list-inside space-y-1 mt-1 text-sm">
            <li>Double-check that the username is your <strong>full email address</strong>, not just the part before @</li>
            <li>Ensure your firewall or network is not blocking ports 993 or 587</li>
            <li>Check that <strong>Enable IMAP access</strong> (and <strong>Enable SMTP submission</strong> for sending) is on in Settings → IMAP/SMTP</li>
            <li>Use your mailbox password: app passwords from Settings → Calendar only work for calendar apps (CalDAV)</li>
            <li>Verify your domain is fully verified in your Airsend workspace before connecting</li>
            <li>For a shared mailbox, sign in as <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">shared@domain*you@domain</code> with your own password, and check that IMAP is on for both accounts</li>
          </ul>
        </AlertDescription>
      </Alert>
    </div>
  )
}
