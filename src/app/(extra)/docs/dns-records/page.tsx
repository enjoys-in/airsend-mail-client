import { pageMetadata } from "@/lib/meta/MetaTags";
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Info, AlertTriangle } from "lucide-react"

export const metadata = pageMetadata("docs/dns-records");

export default function DnsRecordsDocs() {
  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <h1 className="text-3xl font-bold text-neutral-900 dark:text-neutral-100">
          DNS Records
        </h1>
        <p className="text-neutral-600 dark:text-neutral-400 text-lg">
          Configure your DNS records properly to authenticate your emails and ensure reliable delivery.
          All records are essential for email authentication and deliverability.
        </p>
        <p className="text-neutral-600 dark:text-neutral-400">
          Your domain&apos;s page in <strong>Admin › Domains</strong> lists the exact records for that domain, with a
          copy button for each value. The records below are what AirSend generates; the domain is verified once the MX,
          SPF, DKIM and DMARC records all pass. Verify reads each record by its rules rather than comparing text, so your
          own additions (other senders, your own DMARC reports) are fine. Under a record that doesn&apos;t pass, the domain
          page says why, and it adds a warning under one that passes but is risky.
        </p>
      </div>

      {/* MX Record */}
      <section id="mx" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">MX Record (Mail Exchange)</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          An MX record specifies which mail servers are responsible for receiving email on behalf of your domain.
          When someone sends an email to <code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">user@yourdomain.com</code>,
          the sender&apos;s mail server queries DNS for the MX records to determine where to deliver the message.
        </p>

        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-3">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Configuration</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Field</TableHead>
                  <TableHead>Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">Type</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">MX</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Host</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">@</code> (or yourdomain.com)</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Value</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">mail.enjoys.in</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Priority</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">5</code></TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Important</AlertTitle>
          <AlertDescription>
            MX records must point to a hostname, not an IP address. Ensure the hostname has a valid A record.
            Without MX records, your domain cannot receive email. Verify passes when <code className="text-sm">mail.enjoys.in</code> is
            among your MX records, at any priority; if another host has the same or a better (lower) priority, the domain
            page warns that mail can go there instead.
          </AlertDescription>
        </Alert>
      </section>

      {/* SPF Record */}
      <section id="spf" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">SPF Record (Sender Policy Framework)</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          SPF allows domain owners to specify which mail servers are authorized to send email on behalf of their domain.
          Without SPF, anyone can forge emails that appear to come from your domain.
        </p>

        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-3">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Configuration</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Field</TableHead>
                  <TableHead>Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">Type</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">TXT</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Host</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">@</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Value</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">v=spf1 include:spf.enjoys.in ~all</code></TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-3">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">SPF Policy Qualifiers</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Qualifier</TableHead>
                  <TableHead>Meaning</TableHead>
                  <TableHead>Recommended</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium"><code className="text-sm">~all</code></TableCell>
                  <TableCell>Soft fail — accept but mark as suspicious</TableCell>
                  <TableCell>Yes: the value AirSend generates</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium"><code className="text-sm">-all</code></TableCell>
                  <TableCell>Hard fail — reject unauthorized senders</TableCell>
                  <TableCell>Also fine: stricter, once all your senders are listed</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium"><code className="text-sm">?all</code></TableCell>
                  <TableCell>Neutral — no policy enforced</TableCell>
                  <TableCell>Not recommended: verifies, with a warning</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium"><code className="text-sm">+all</code></TableCell>
                  <TableCell>Pass — any server on the internet may send as your domain</TableCell>
                  <TableCell>Never: verifies, with a warning</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>One SPF Record Only</AlertTitle>
          <AlertDescription>
            You can only have one SPF record per domain. If you use multiple email providers, combine all includes into a single record.
            SPF also has a 10 DNS lookup limit — exceeding this causes a permanent error.
          </AlertDescription>
        </Alert>

        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>What Verify Checks</AlertTitle>
          <AlertDescription>
            <p>
              SPF passes when your domain has exactly one TXT record starting with <code className="text-sm">v=spf1</code> and
              it contains <code className="text-sm">include:spf.enjoys.in</code> before the <code className="text-sm">all</code>.
              Other senders are fine, for example{" "}
              <code className="text-sm">v=spf1 include:spf.enjoys.in include:_spf.google.com ~all</code>.
            </p>
            <p className="mt-2">
              It fails, with the reason on the domain page, when there are two or more SPF records, when the include is missing,
              has a <code className="text-sm">-</code>, <code className="text-sm">~</code> or <code className="text-sm">?</code> in front
              of it or comes after <code className="text-sm">all</code>, or when the record itself has more than 10 terms that
              need a DNS lookup (<code className="text-sm">include</code>, <code className="text-sm">a</code>,{" "}
              <code className="text-sm">mx</code>, <code className="text-sm">ptr</code>, <code className="text-sm">exists</code>,{" "}
              <code className="text-sm">redirect</code>). Includes inside your includes aren&apos;t counted, so keep the total
              in mind. It warns about <code className="text-sm">+all</code>, <code className="text-sm">?all</code> and a record
              without <code className="text-sm">all</code>.
            </p>
          </AlertDescription>
        </Alert>
      </section>

      {/* DKIM Record */}
      <section id="dkim" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">DKIM Record (DomainKeys Identified Mail)</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          DKIM allows the sender to digitally sign outgoing emails using a private cryptographic key.
          The receiving server retrieves the public key from your DNS and uses it to verify the signature,
          confirming the message was not altered in transit.
        </p>

        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-3">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Configuration</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Field</TableHead>
                  <TableHead>Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">Type</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">TXT</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Host</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">default._domainkey</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Value</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">v=DKIM1; k=rsa; p=YOUR_PUBLIC_KEY_HERE</code></TableCell>
                </TableRow>
              </TableBody>
            </Table>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              A 2048-bit RSA key pair is generated when you add your domain. Copy the public key value exactly from your
              domain&apos;s page in Admin › Domains.
            </p>
          </CardContent>
        </Card>

        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-3">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Headers Signed by DKIM</h3>
            <div className="flex flex-wrap gap-2">
              {["From", "To", "Subject", "Date", "Message-ID", "In-Reply-To", "References", "MIME-Version"].map((h) => (
                <span key={h} className="px-2 py-1 text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 rounded-md">{h}</span>
              ))}
            </div>
          </CardContent>
        </Card>

        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Long TXT Records</AlertTitle>
          <AlertDescription>
            If your DKIM public key is longer than 255 characters, some DNS providers require you to split it into
            multiple quoted strings. That&apos;s fine: Verify joins the strings and ignores spaces and line breaks, then
            compares the <code className="text-sm">p=</code> key with your domain&apos;s key. The other tags and their order
            don&apos;t matter, but the key must be complete.
          </AlertDescription>
        </Alert>
      </section>

      {/* DMARC Record */}
      <section id="dmarc" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">DMARC Record</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          DMARC builds on SPF and DKIM, allowing domain owners to publish a policy for how receiving servers should
          handle emails that fail authentication checks. It also provides reporting to monitor unauthorized use.
        </p>

        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-3">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Configuration</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Field</TableHead>
                  <TableHead>Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">Type</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">TXT</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Host</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">_dmarc</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Value</TableCell>
                  <TableCell className="break-all"><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc-reports@airsend.in</code></TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-3">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">DMARC Tags Explained</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tag</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium"><code className="text-sm">v=DMARC1</code></TableCell>
                  <TableCell>Version identifier (required)</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium"><code className="text-sm">p=quarantine</code></TableCell>
                  <TableCell>Policy: <strong>none</strong> (monitor), <strong>quarantine</strong> (spam), or <strong>reject</strong> (block)</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium"><code className="text-sm">rua</code></TableCell>
                  <TableCell>Where receivers send daily aggregate reports. Keep <code className="text-sm">mailto:dmarc-reports@airsend.in</code> first to see them on the domain&apos;s Reports tab in h-panel; your own addresses can follow, comma separated</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium"><code className="text-sm">ruf</code></TableCell>
                  <TableCell>Failure (forensic) reports. Optional; AirSend doesn&apos;t take them, because they carry message content</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium"><code className="text-sm">adkim</code></TableCell>
                  <TableCell>DKIM alignment: <strong>r</strong> (relaxed) or <strong>s</strong> (strict)</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium"><code className="text-sm">aspf</code></TableCell>
                  <TableCell>SPF alignment: <strong>r</strong> (relaxed) or <strong>s</strong> (strict)</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium"><code className="text-sm">pct</code></TableCell>
                  <TableCell>Percentage of messages the policy applies to (1-100)</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/50">
          <CardContent className="pt-6 space-y-3">
            <h3 className="font-semibold text-blue-800 dark:text-blue-300">What Verify Checks</h3>
            <p className="text-blue-700 dark:text-blue-400 text-sm">
              AirSend generates a <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">p=quarantine</code> policy with
              aggregate reports to <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">dmarc-reports@airsend.in</code>:
              the domain&apos;s Reports tab in h-panel shows who sends as your domain, how much passes, and when it is safe to move
              from <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">none</code> to{" "}
              <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">quarantine</code> to{" "}
              <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">reject</code>.{" "}
              You can keep your own record instead: DMARC passes when <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">_dmarc</code> has
              exactly one TXT record starting with <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">v=DMARC1</code> and
              its <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">p=</code> is{" "}
              <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">none</code>,{" "}
              <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">quarantine</code> or{" "}
              <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">reject</code>. Any report addresses,{" "}
              <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">pct</code> and alignment settings are fine.{" "}
              <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">p=none</code> passes with a warning: it only
              monitors, and failing mail is still delivered. Two DMARC records fail, because receivers then ignore DMARC.
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Other records */}
      <section id="other-records" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">Other Records on the Domain Page</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          The domain page also lists these records. They help mail apps find their settings and protect mail in transit,
          but they aren&apos;t needed for verification.
        </p>

        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-3">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Host</TableHead>
                  <TableHead>Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>TXT</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">_mta-sts</code></TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">v=STSv1; id=…</code> (the id is shown on the domain page)</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>CNAME</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">mta-sts</code></TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">mta-sts.enjoys.in</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>CNAME</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">autoconfig</code></TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">autoconfig.enjoys.in</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>CNAME</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">autodiscover</code></TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">autodiscover.enjoys.in</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>SRV</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">_submission._tcp</code></TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">0 1 587 mail.enjoys.in</code> (priority, weight, port, target): sending, STARTTLS</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>SRV</TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">_imaps._tcp</code></TableCell>
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">0 1 993 mail.enjoys.in</code> (priority, weight, port, target): IMAP over SSL/TLS</TableCell>
                </TableRow>
              </TableBody>
            </Table>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              The two SRV records (RFC 6186 and RFC 8314) let mail apps find the servers from your address. Most DNS providers
              ask for the fields one by one: priority <code className="text-sm">0</code>, weight <code className="text-sm">1</code>,
              the port and the target <code className="text-sm">mail.enjoys.in</code>; the domain page lists each. There are no
              <code className="text-sm"> _submissions._tcp</code> or <code className="text-sm">_imap._tcp</code> records:
              ports 465 and 143 aren&apos;t offered.
            </p>
          </CardContent>
        </Card>
      </section>

      {/* PTR Record */}
      <section id="ptr" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">PTR Record (Reverse DNS)</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          A PTR record maps an IP address back to a hostname. When your mail server sends an email,
          the receiving server performs a reverse DNS lookup to verify that the IP resolves to a valid hostname
          associated with your domain.
        </p>

        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-4">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">How to Set Up PTR</h3>
            <ol className="list-decimal list-inside space-y-2 text-neutral-600 dark:text-neutral-400">
              <li>Contact your VPS or dedicated server provider (not your DNS registrar)</li>
              <li>Request a PTR record for your server IP pointing to your mail server hostname (e.g., <code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">mail.yourdomain.com</code>)</li>
              <li>Ensure the PTR hostname has a matching A record that resolves back to the same IP</li>
              <li>This creates forward-confirmed reverse DNS (FCrDNS)</li>
            </ol>
          </CardContent>
        </Card>

        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Shared Hosting</AlertTitle>
          <AlertDescription>
            If you are on shared hosting, you may not be able to set a PTR record for your IP.
            Consider upgrading to a dedicated IP for sending email. Also ensure the PTR hostname
            matches your HELO/EHLO hostname used during SMTP connections.
          </AlertDescription>
        </Alert>
      </section>
    </div>
  )
}
