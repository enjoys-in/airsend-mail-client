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
          SPF, DKIM and DMARC records are all found.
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
            Without MX records, your domain cannot receive email.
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
                  <TableCell>Use this: it&apos;s the value AirSend generates and checks</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium"><code className="text-sm">-all</code></TableCell>
                  <TableCell>Hard fail — reject unauthorized senders</TableCell>
                  <TableCell>Not with AirSend: the domain check expects <code className="text-sm">~all</code></TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium"><code className="text-sm">?all</code></TableCell>
                  <TableCell>Neutral — no policy enforced</TableCell>
                  <TableCell>Not recommended</TableCell>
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
          <AlertTitle>Verification Compares the Whole Record</AlertTitle>
          <AlertDescription>
            When you press <strong>Verify DNS records</strong>, AirSend compares your SPF record with{" "}
            <code className="text-sm">v=spf1 include:spf.enjoys.in ~all</code> exactly (spaces are ignored). A record that also
            includes other providers, such as <code className="text-sm">v=spf1 include:spf.enjoys.in include:_spf.google.com ~all</code>,
            still authorizes AirSend, but the domain page shows SPF as not verified.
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
            multiple quoted strings. Ensure there are no extra spaces or line breaks in the key value.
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
                  <TableCell className="break-all"><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc-reports@yourdomain.com; ruf=mailto:dmarc-failures@yourdomain.com</code></TableCell>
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
                  <TableCell>Aggregate report email address</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium"><code className="text-sm">ruf</code></TableCell>
                  <TableCell>Forensic report email address</TableCell>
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
            <h3 className="font-semibold text-blue-800 dark:text-blue-300">Use the Value as Shown</h3>
            <p className="text-blue-700 dark:text-blue-400 text-sm">
              AirSend generates a <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">p=quarantine</code> policy,
              with aggregate reports to <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">dmarc-reports@</code> and
              failure reports to <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded">dmarc-failures@</code> your
              domain. Verification compares the whole DMARC record with that value (spaces are ignored), so a different policy
              or report address shows DMARC as not verified.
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
                  <TableCell><code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">10 10 587 mail.enjoys.in</code> (priority, weight, port, target)</TableCell>
                </TableRow>
              </TableBody>
            </Table>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              The domain page currently labels the <code className="text-sm">_submission._tcp</code> record as TXT. Publish it as
              an SRV record with the four values above, so mail apps can find the SMTP server.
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
