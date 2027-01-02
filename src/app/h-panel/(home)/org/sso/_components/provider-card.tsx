"use client"

import * as React from "react"
import { Check, Copy, Download, FileUp, KeyRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Pill, Section } from "../../_components/kit"
import { cn } from "@/lib/utils"
import type { SsoProvider, SsoSamlCert, SsoSettings } from "@/lib/types/sso"
import type { SamlSource, SsoDraft } from "../_lib/draft"
import { PRESETS, presetInfo, SAML_PRESETS, samlPresetInfo } from "../_lib/presets"

export function CopyButton({ value, label }: { value: string; label: string }) {
    const [copied, setCopied] = React.useState(false)
    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            aria-label={`Copy ${label}`}
            onClick={() => {
                void navigator.clipboard?.writeText(value).then(() => {
                    setCopied(true)
                    window.setTimeout(() => setCopied(false), 1500)
                })
            }}
        >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
        </Button>
    )
}

/** A value to register at the identity provider, with a copy button. */
export function CopyField({ label, value, help }: { label: string; value: string; help?: React.ReactNode }) {
    return (
        <div className="space-y-1">
            <p className="text-xs font-medium">{label}</p>
            <div className="flex items-center gap-1 rounded-md border border-border/70 bg-muted/40 pl-3">
                <code className="min-w-0 flex-1 break-all py-1.5 font-mono text-xs">{value || "—"}</code>
                {value && <CopyButton value={value} label={label} />}
            </div>
            {help && <p className="text-[11px] text-muted-foreground">{help}</p>}
        </div>
    )
}

function Choice({ active, onClick, title, text }: { active: boolean; onClick: () => void; title: string; text: string }) {
    return (
        <button
            type="button"
            role="radio"
            aria-checked={active}
            onClick={onClick}
            className={cn(
                "flex-1 rounded-lg border px-3.5 py-3 text-left transition-colors",
                active ? "border-foreground/50 bg-muted/50" : "border-border/70 hover:bg-muted/30"
            )}
        >
            <span className="block text-sm font-medium">{title}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">{text}</span>
        </button>
    )
}

type Patch = (change: Partial<SsoDraft>) => void
type SamlPatch = (change: Partial<SsoDraft["saml"]>) => void

/**
 * Which identity provider, and how to reach it: OpenID Connect (with presets that prefill and explain the issuer) or
 * SAML (AirSend's service-provider values to copy; the IdP from its metadata URL, pasted metadata, or typed in).
 */
export function ProviderCard({
    settings,
    draft,
    onChange,
    disabled,
}: {
    settings: SsoSettings
    draft: SsoDraft
    onChange: Patch
    disabled?: boolean
}) {
    // SAML presets are Okta, Entra ID, Google Workspace and Other: another OIDC preset becomes Other there
    const setProvider = (provider: SsoProvider) =>
        onChange(provider === "saml" && !SAML_PRESETS.some((p) => p.value === draft.preset) ? { provider, preset: "generic" } : { provider })
    return (
        <Section title="Identity provider" description="Register AirSend at your identity provider, then enter what it gives you here.">
            <fieldset disabled={disabled} className="space-y-5">
                <div role="radiogroup" aria-label="Protocol" className="flex flex-col gap-2 sm:flex-row">
                    <Choice
                        active={draft.provider === "oidc"}
                        onClick={() => setProvider("oidc")}
                        title="OpenID Connect"
                        text="Okta, Microsoft Entra ID, Google Workspace, Auth0, Keycloak or any OIDC provider."
                    />
                    <Choice active={draft.provider === "saml"} onClick={() => setProvider("saml")} title="SAML 2.0" text="Any SAML identity provider (ADFS, OneLogin, Okta, Entra ID…)." />
                </div>
                {draft.provider === "oidc" ? (
                    <OidcFields settings={settings} draft={draft} onChange={onChange} />
                ) : (
                    <SamlFields
                        settings={settings}
                        draft={draft}
                        onChange={(saml) => onChange({ saml: { ...draft.saml, ...saml } })}
                        onPreset={(preset) => {
                            // Google has no metadata URL: its preset opens the paste box (unless something is entered already)
                            const source = samlPresetInfo(preset).source
                            const empty = !draft.saml.metadata_url.trim() && !draft.saml.metadata_xml.trim() && !draft.saml.entity_id.trim()
                            onChange({ preset, saml: empty ? { ...draft.saml, source } : draft.saml })
                        }}
                    />
                )}
            </fieldset>
        </Section>
    )
}

function OidcFields({ settings, draft, onChange }: { settings: SsoSettings; draft: SsoDraft; onChange: Patch }) {
    const preset = presetInfo(draft.preset)
    const hasSecret = !!settings.config?.has_client_secret
    return (
        <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="sso-preset">Provider</Label>
                    <Select
                        value={draft.preset}
                        onValueChange={(value) => {
                            const next = presetInfo(value as SsoDraft["preset"])
                            // A provider whose issuer is the same for everyone fills it in; another one clears that value
                            const issuer = next.issuerValue && !draft.issuer.trim() ? next.issuerValue : draft.issuer === preset.issuerValue && !next.issuerValue ? "" : draft.issuer
                            onChange({ preset: next.value, issuer })
                        }}
                    >
                        <SelectTrigger id="sso-preset">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {PRESETS.map((p) => (
                                <SelectItem key={p.value} value={p.value}>
                                    {p.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            <div className="rounded-lg border border-border/70 p-4">
                <p className="text-xs font-medium">At {preset.label}</p>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-muted-foreground">
                    {preset.steps.map((step) => (
                        <li key={step}>{step}</li>
                    ))}
                </ol>
                <div className="mt-3">
                    <CopyField label="Redirect URI" value={settings.redirect_uri} help="Also called callback or reply URL. Register exactly this value." />
                </div>
            </div>

            <div className="space-y-2">
                <Label htmlFor="sso-issuer">Issuer URL</Label>
                <Input
                    id="sso-issuer"
                    type="url"
                    inputMode="url"
                    autoComplete="off"
                    spellCheck={false}
                    value={draft.issuer}
                    placeholder={preset.issuerPlaceholder}
                    onChange={(e) => onChange({ issuer: e.target.value })}
                />
                <p className="text-[11px] text-muted-foreground">{preset.issuerHelp}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="sso-client-id">Client ID</Label>
                    <Input id="sso-client-id" autoComplete="off" spellCheck={false} value={draft.client_id} onChange={(e) => onChange({ client_id: e.target.value })} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="sso-client-secret">
                        Client secret{!preset.secretRequired && <span className="font-normal text-muted-foreground"> (optional for {preset.label})</span>}
                    </Label>
                    {hasSecret && !draft.replacingSecret ? (
                        <div className="flex items-center gap-2">
                            <div className="flex h-9 flex-1 items-center gap-2 rounded-md border border-border/70 bg-muted/40 px-3 text-xs text-muted-foreground">
                                <KeyRound className="h-3.5 w-3.5" />
                                {draft.clearSecret ? "Removed on save" : "A secret is saved"}
                            </div>
                            <Button type="button" variant="outline" size="sm" onClick={() => onChange({ replacingSecret: true, clearSecret: false })}>
                                Replace secret
                            </Button>
                            {!preset.secretRequired && !draft.clearSecret && (
                                <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ clearSecret: true })}>
                                    Remove
                                </Button>
                            )}
                        </div>
                    ) : (
                        <div className="flex items-center gap-2">
                            <Input
                                id="sso-client-secret"
                                type="password"
                                autoComplete="new-password"
                                value={draft.client_secret}
                                placeholder={hasSecret ? "The new secret" : "From your provider"}
                                onChange={(e) => onChange({ client_secret: e.target.value })}
                            />
                            {hasSecret && (
                                <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ replacingSecret: false, client_secret: "" })}>
                                    Keep saved
                                </Button>
                            )}
                        </div>
                    )}
                    <p className="text-[11px] text-muted-foreground">Stored encrypted and never shown again; it only goes to your provider.</p>
                </div>
            </div>

            <details className="text-xs">
                <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Advanced</summary>
                <div className="mt-3 space-y-2">
                    <Label htmlFor="sso-scopes">Scopes</Label>
                    <Input id="sso-scopes" spellCheck={false} value={draft.scopes} onChange={(e) => onChange({ scopes: e.target.value })} />
                    <p className="text-[11px] text-muted-foreground">openid and email are always added.</p>
                </div>
            </details>
        </div>
    )
}

const SOURCES: { value: SamlSource; label: string }[] = [
    { value: "url", label: "Metadata URL" },
    { value: "xml", label: "Paste metadata XML" },
    { value: "manual", label: "Enter manually" },
]

/** A stored IdP certificate: fingerprint, subject, and when it expires (expired red, within 30 days amber). */
function CertRow({ cert }: { cert: SsoSamlCert }) {
    const [now] = React.useState(() => Date.now())
    const date = cert.expires_at ? new Date(cert.expires_at) : null
    const label = date ? date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : null
    const days = date ? Math.floor((date.getTime() - now) / 86_400_000) : null
    return (
        <li className="space-y-0.5 px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 truncate" title={cert.subject ?? undefined}>
                    {cert.subject ?? "Certificate"}
                </span>
                {cert.expired || (days !== null && days < 0) ? (
                    <Pill tone="red">Expired{label ? ` ${label}` : ""}</Pill>
                ) : days !== null && days <= 30 ? (
                    <Pill tone="amber">Expires {label}</Pill>
                ) : (
                    <span className="text-muted-foreground">{label ? `Expires ${label}` : "No expiry given"}</span>
                )}
            </div>
            <code className="block break-all font-mono text-[11px] text-muted-foreground">SHA-256 {cert.fingerprint_sha256}</code>
        </li>
    )
}

function SamlFields({
    settings,
    draft,
    onChange,
    onPreset,
}: {
    settings: SsoSettings
    draft: SsoDraft
    onChange: SamlPatch
    onPreset: (preset: SsoDraft["preset"]) => void
}) {
    const sp = settings.sp
    const preset = samlPresetInfo(draft.preset)
    const saved = settings.config?.provider === "saml" ? settings.config.saml : null
    const fileRef = React.useRef<HTMLInputElement>(null)
    const s = draft.saml

    return (
        <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="saml-preset">Provider</Label>
                    <Select value={preset.value} onValueChange={(v) => onPreset(v as SsoDraft["preset"])}>
                        <SelectTrigger id="saml-preset">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {SAML_PRESETS.map((p) => (
                                <SelectItem key={p.value} value={p.value}>
                                    {p.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            <div className="rounded-lg border border-border/70 p-4">
                <p className="text-xs font-medium">At {preset.label} (AirSend is the service provider)</p>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-muted-foreground">
                    {preset.steps.map((step) => (
                        <li key={step}>{step}</li>
                    ))}
                </ol>
                {sp ? (
                    <div className="mt-3 space-y-3">
                        <CopyField label="Entity ID (audience)" value={sp.entity_id} />
                        <CopyField label="ACS URL (reply / single sign-on URL)" value={sp.acs_url} />
                        <CopyField label="Metadata URL" value={sp.metadata_url} />
                        {sp.metadata_url && (
                            <Button asChild variant="outline" size="sm">
                                <a href={sp.metadata_url} target="_blank" rel="noopener noreferrer" download>
                                    <Download className="mr-1.5 h-3.5 w-3.5" />
                                    Download AirSend&apos;s metadata
                                </a>
                            </Button>
                        )}
                        <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-muted-foreground">
                            <li>The NameID (EmailAddress format) or an attribute must carry the user&apos;s AirSend mailbox address.</li>
                            <li>Sign the response or the assertion (RSA-SHA256). Turn assertion encryption off: encrypted assertions are refused.</li>
                            <li>Start sign-in from AirSend: sign-in started at the identity provider (IdP-initiated, app tiles) isn&apos;t supported.</li>
                        </ul>
                    </div>
                ) : (
                    <p className="mt-2 text-xs text-muted-foreground">AirSend&apos;s entity ID and ACS URL appear here once this server offers SAML.</p>
                )}
            </div>

            <div className="space-y-3">
                <div role="radiogroup" aria-label="IdP details" className="inline-flex flex-wrap rounded-md border border-border/70 p-0.5">
                    {SOURCES.map((o) => (
                        <button
                            key={o.value}
                            type="button"
                            role="radio"
                            aria-checked={s.source === o.value}
                            onClick={() => onChange({ source: o.value })}
                            className={cn(
                                "rounded px-2.5 py-1 text-xs transition-colors",
                                s.source === o.value ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
                            )}
                        >
                            {o.label}
                        </button>
                    ))}
                </div>

                {s.source === "url" && (
                    <div className="space-y-2">
                        <Label htmlFor="saml-metadata-url">IdP metadata URL</Label>
                        <Input
                            id="saml-metadata-url"
                            type="url"
                            spellCheck={false}
                            value={s.metadata_url}
                            placeholder="https://idp.example.com/metadata.xml"
                            onChange={(e) => onChange({ metadata_url: e.target.value })}
                        />
                        <p className="text-[11px] text-muted-foreground">
                            Fetched when you save: AirSend reads the entity ID, sign-in URL and certificates from it.
                        </p>
                    </div>
                )}

                {saved && s.source !== "manual" && (
                    <dl className="space-y-1 rounded-md bg-muted/40 p-2.5 text-[11px]">
                        <div className="grid grid-cols-[90px_minmax(0,1fr)] gap-2">
                            <dt className="text-muted-foreground">Entity ID</dt>
                            <dd className="break-all font-mono">{saved.idp_entity_id ?? "—"}</dd>
                        </div>
                        <div className="grid grid-cols-[90px_minmax(0,1fr)] gap-2">
                            <dt className="text-muted-foreground">Sign-in URL</dt>
                            <dd className="break-all font-mono">{saved.idp_sso_url ?? "—"}</dd>
                        </div>
                    </dl>
                )}

                {s.source === "xml" && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <Label htmlFor="saml-metadata-xml">IdP metadata XML</Label>
                            <Button type="button" variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
                                <FileUp className="mr-1.5 h-3.5 w-3.5" />
                                Open file
                            </Button>
                            <input
                                ref={fileRef}
                                type="file"
                                accept=".xml,application/xml,text/xml"
                                className="hidden"
                                onChange={(e) => {
                                    const file = e.target.files?.[0]
                                    e.target.value = ""
                                    if (!file || file.size > 1024 * 1024) return
                                    void file.text().then((text) => onChange({ metadata_xml: text }))
                                }}
                            />
                        </div>
                        <Textarea
                            id="saml-metadata-xml"
                            rows={6}
                            spellCheck={false}
                            className="font-mono text-xs"
                            value={s.metadata_xml}
                            placeholder={saved ? "Paste new metadata to replace the saved values" : '<EntityDescriptor xmlns="urn:oasis:names:tc:SAML:2.0:metadata" …>'}
                            onChange={(e) => onChange({ metadata_xml: e.target.value })}
                        />
                    </div>
                )}

                {s.source === "manual" && (
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="saml-entity">IdP entity ID (issuer)</Label>
                            <Input id="saml-entity" spellCheck={false} value={s.entity_id} onChange={(e) => onChange({ entity_id: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="saml-sso-url">IdP sign-in URL (SSO URL)</Label>
                            <Input id="saml-sso-url" type="url" spellCheck={false} value={s.sso_url} onChange={(e) => onChange({ sso_url: e.target.value })} />
                        </div>
                    </div>
                )}

                {(s.source === "manual" || (saved?.idp_certs.length ?? 0) > 0) && (
                    <div className="space-y-2">
                        <Label htmlFor={s.source === "manual" ? "saml-certs" : undefined}>Signing certificates</Label>
                        {saved && saved.idp_certs.length > 0 && (
                            <ul className="divide-y divide-border/70 rounded-md border border-border/70">
                                {saved.idp_certs.map((c) => (
                                    <CertRow key={c.fingerprint_sha256} cert={c} />
                                ))}
                            </ul>
                        )}
                        {s.source === "manual" && (
                        <Textarea
                            id="saml-certs"
                            rows={4}
                            spellCheck={false}
                            className="font-mono text-xs"
                            value={s.certs_pem}
                            placeholder={saved?.idp_certs.length ? "Paste PEM certificates to replace the saved ones" : "-----BEGIN CERTIFICATE-----\n…\n-----END CERTIFICATE-----"}
                            onChange={(e) => onChange({ certs_pem: e.target.value })}
                        />
                        )}
                        <p className="text-[11px] text-muted-foreground">
                            {s.source === "manual"
                                ? "One or more PEM certificates (during a rollover, paste the old and the new one)."
                                : "Read from the metadata; new metadata replaces them."}
                        </p>
                    </div>
                )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="saml-email-attr">E-mail attribute (optional)</Label>
                    <Input
                        id="saml-email-attr"
                        spellCheck={false}
                        value={s.email_attribute}
                        placeholder="NameID, or e.g. http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress"
                        onChange={(e) => onChange({ email_attribute: e.target.value })}
                    />
                </div>
                <div className="flex items-start justify-between gap-4 rounded-md border border-border/70 px-3 py-2.5">
                    <div className="min-w-0 space-y-0.5">
                        <Label htmlFor="saml-sign">Sign requests</Label>
                        <p className="text-[11px] text-muted-foreground">
                            Only when your IdP insists on signed requests (its metadata says WantAuthnRequestsSigned): then give it AirSend&apos;s certificate
                            from the metadata above.
                        </p>
                    </div>
                    <Switch id="saml-sign" checked={s.sign_requests} onCheckedChange={(v) => onChange({ sign_requests: v })} />
                </div>
            </div>
        </div>
    )
}
