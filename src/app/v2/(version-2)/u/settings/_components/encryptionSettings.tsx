"use client"

import { memo, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Key, Download } from "lucide-react"
import { SettingsPageHeader, SettingsSection } from "./shared"
import { Badge } from "@/components/ui/badge"
import { getMailboxKey } from "@/lib/mail/mail-keys"

interface KeyDetails {
  fingerprint: string
  algorithm: string
  created: Date
  armored: string
}

/** The mailbox's PGP key (fetched for reading mail anyway, kept in memory): its details and public half. */
function EncryptionSettings({ email }: { email: string }) {
  const [details, setDetails] = useState<KeyDetails | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    getMailboxKey(email.toLowerCase())
      .then(({ publicKey }) => {
        if (cancelled) return
        const info = publicKey.getAlgorithmInfo() as { algorithm: string; bits?: number; curve?: string }
        setDetails({
          fingerprint: publicKey.getFingerprint().toUpperCase().replace(/(.{4})/g, "$1 ").trim(),
          algorithm: [info.algorithm, info.bits ? `${info.bits}-bit` : info.curve].filter(Boolean).join(" "),
          created: publicKey.getCreationTime(),
          armored: publicKey.armor(),
        })
      })
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [email])

  const download = () => {
    if (!details) return
    const url = URL.createObjectURL(new Blob([details.armored], { type: "application/pgp-keys" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `${email}-public-key.asc`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="w-full space-y-8 animate-in fade-in duration-150">
      <SettingsPageHeader
        title="Encryption and keys"
        description="Your mailbox's PGP key. Mail is stored encrypted with it and decrypted in your browser."
        icon={<Key className="size-5" />}
        badge={<Badge variant="outline" className="text-xs font-normal">Security</Badge>}
      />

      <div className="space-y-6">
        <SettingsSection
          title="PGP Key"
          description="Share the public key so others can verify or encrypt mail to this address"
          icon={<Key className="size-4" />}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2">
            <div className="space-y-1 min-w-0">
              {details ? (
                <>
                  <p className="text-sm font-medium text-foreground">{details.algorithm}</p>
                  <p className="text-xs text-muted-foreground font-mono break-all">{details.fingerprint}</p>
                  <p className="text-xs text-muted-foreground">Created {details.created.toLocaleDateString()}</p>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">{failed ? "The key could not be loaded." : "Loading key…"}</p>
              )}
            </div>
            <Button variant="outline" size="sm" className="h-9 shrink-0 text-xs sm:text-sm font-normal gap-1.5" disabled={!details} onClick={download}>
              <Download className="size-3.5" />
              Download public key
            </Button>
          </div>
        </SettingsSection>
      </div>
    </div>
  )
}

export default memo(EncryptionSettings)
