// Single sign-on for an organization's mailboxes (airsend-api docs/sso.md). Owner settings in h-panel > Organization >
// Single sign-on (admin router, the organization's owner only; 403 otherwise), and the web app's sign-in (public
// discover, start, callback, exchange). Not configured is a 200 with `configured: false`; a 404 means the API has no
// such route (hide the feature).

export type SsoProvider = "oidc" | "saml"
export type SsoPreset = "okta" | "entra" | "google" | "auth0" | "keycloak" | "generic"

/** A stored IdP signing certificate as the API shows it (never the PEM). */
export interface SsoSamlCert {
    fingerprint_sha256: string
    subject: string | null
    not_before: string | null
    expires_at: string | null
    expired: boolean
}

/** SAML as the API answers it (`config.saml`, and the tested settings of a SAML test). */
export interface SsoSamlState {
    idp_entity_id: string | null
    idp_sso_url: string | null
    idp_metadata_url: string | null
    idp_certs: SsoSamlCert[]
    sign_requests: boolean
    email_attribute: string | null
}

/** What to register at a SAML IdP (AirSend is the service provider). */
export interface SsoServiceProvider {
    entity_id: string
    acs_url: string
    metadata_url: string
}

export interface SsoConfig {
    provider: SsoProvider
    preset: SsoPreset | null
    issuer: string | null
    client_id: string | null
    /** The secret itself is never returned. */
    has_client_secret: boolean
    scopes: string | null
    allowed_domain_ids: string[]
    enabled: boolean
    require_sso: boolean
    idp_enforces_mfa: boolean
    break_glass_emails: string[]
    updated_at: string | null
    last_test: { at: string; ok: boolean; message: string | null } | null
    saml: SsoSamlState | null
}

export interface SsoDomainOption {
    id: string
    domain_name: string
    status: string
    selectable: boolean
}

export interface SsoSettings {
    /** The owner's plan includes SSO. */
    available: boolean
    plan: string
    configured: boolean
    /** OIDC: register this at the IdP. */
    redirect_uri: string
    config: SsoConfig | null
    domains: SsoDomainOption[]
    /** The owner's own address when it is a mailbox here (keeps its password), else null. */
    owner_break_glass: string | null
    start_url: string
    /** SAML: AirSend's service-provider values (entity ID, ACS URL, metadata), shown before anything is saved. null on an API without SAML. */
    sp: SsoServiceProvider | null
}

/** PUT / test `saml`: an omitted field keeps its stored value. Metadata (XML or URL) fills entity ID, SSO URL and certificates; explicit fields in the same request win. */
export interface SsoSamlInput {
    idp_metadata_xml?: string
    /** null or "": forget the stored URL. */
    idp_metadata_url?: string | null
    idp_entity_id?: string
    idp_sso_url?: string
    /** PEM certificates (1–5), replacing the stored ones. Omitted: the stored ones are kept. */
    idp_certs?: string[]
    sign_requests?: boolean
    /** null or "": the NameID (emailAddress format) is used. */
    email_attribute?: string | null
}

/** PUT body: every field optional, omitted = unchanged. */
export interface SsoSettingsInput {
    provider?: SsoProvider
    preset?: SsoPreset
    issuer?: string
    client_id?: string
    /** Omit: keep; null or "": remove. */
    client_secret?: string | null
    scopes?: string
    allowed_domain_ids?: string[]
    enabled?: boolean
    require_sso?: boolean
    idp_enforces_mfa?: boolean
    break_glass_emails?: string[]
    saml?: SsoSamlInput
}

export interface SsoTestResult {
    ok: boolean
    /** OIDC keys: issuer, discovery, endpoints, jwks, client_secret, domains, plan. SAML: entity_id, sso_url, certs, metadata, sp_key, domains, plan. */
    checks: { key: string; ok: boolean; message: string }[]
    /** OIDC only (null for SAML). */
    metadata: { issuer?: string; authorization_endpoint?: string; token_endpoint?: string; jwks_uri?: string; keys?: number } | null
    /** SAML: the settings that were tested. */
    saml?: SsoSamlState | null
    sp?: SsoServiceProvider | null
    redirect_uri: string
    tested_at: string
}

export interface SsoAuditEntry {
    id: string
    event: string
    actor: string | null
    email: string | null
    ip: string | null
    detail: Record<string, unknown> | null
    created_at: string
}

/** GET /api/v1/public/sso/discover (always 200). */
export interface SsoDiscovery {
    sso: boolean
    /** Hide the password form (keep a small "Administrator sign-in" link for break-glass mailboxes). */
    required: boolean
    org: { id: string; name: string } | null
    provider: SsoProvider | null
    preset: SsoPreset | null
    start_url: string | null
}

export const NO_SSO: SsoDiscovery = { sso: false, required: false, org: null, provider: null, preset: null, start_url: null }

type Raw = Record<string, unknown>
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {})
const strOrNull = (v: unknown): string | null => (typeof v === "string" && v ? v : v === 0 || typeof v === "number" ? String(v) : null)
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [])
const PRESETS: readonly SsoPreset[] = ["okta", "entra", "google", "auth0", "keycloak", "generic"]
const preset = (v: unknown): SsoPreset | null => (PRESETS.includes(v as SsoPreset) ? (v as SsoPreset) : null)
const provider = (v: unknown): SsoProvider => (v === "saml" ? "saml" : "oidc")

const inEnvelope = (value: unknown): Raw => {
    const outer = obj(value)
    return "result" in outer && outer.result && typeof outer.result === "object" ? obj(outer.result) : outer
}

export function readSp(v: unknown): SsoServiceProvider | null {
    const sp = obj(v)
    const acs = strOrNull(sp.acs_url)
    const entity = strOrNull(sp.entity_id)
    if (!acs && !entity) return null
    return { entity_id: entity ?? "", acs_url: acs ?? "", metadata_url: strOrNull(sp.metadata_url) ?? "" }
}

export function readSaml(v: unknown): SsoSamlState | null {
    if (!v || typeof v !== "object") return null
    const s = obj(v)
    return {
        idp_entity_id: strOrNull(s.idp_entity_id),
        idp_sso_url: strOrNull(s.idp_sso_url),
        idp_metadata_url: strOrNull(s.idp_metadata_url),
        idp_certs: (Array.isArray(s.idp_certs) ? s.idp_certs : []).map((c) => {
            const cert = obj(c)
            return {
                fingerprint_sha256: strOrNull(cert.fingerprint_sha256) ?? strOrNull(cert.fingerprint) ?? "",
                subject: strOrNull(cert.subject),
                not_before: strOrNull(cert.not_before),
                expires_at: strOrNull(cert.expires_at),
                expired: cert.expired === true,
            }
        }),
        sign_requests: s.sign_requests === true,
        email_attribute: strOrNull(s.email_attribute),
    }
}

/** Reads GET/PUT/DELETE /organization/:id/sso (bare or in the envelope) into a full `SsoSettings`. */
export function readSsoSettings(value: unknown): SsoSettings {
    const raw = inEnvelope(value)
    const c = raw.config && typeof raw.config === "object" ? obj(raw.config) : null
    const lastTest = c && c.last_test && typeof c.last_test === "object" ? obj(c.last_test) : null
    const saml = c ? obj(c.saml) : {}
    return {
        available: raw.available === true,
        plan: typeof raw.plan === "string" ? raw.plan : "",
        configured: raw.configured === true,
        redirect_uri: typeof raw.redirect_uri === "string" ? raw.redirect_uri : "",
        config: c
            ? {
                  provider: provider(c.provider),
                  preset: preset(c.preset),
                  issuer: strOrNull(c.issuer),
                  client_id: strOrNull(c.client_id),
                  has_client_secret: c.has_client_secret === true,
                  scopes: strOrNull(c.scopes),
                  allowed_domain_ids: strings(c.allowed_domain_ids),
                  enabled: c.enabled === true,
                  require_sso: c.require_sso === true,
                  idp_enforces_mfa: c.idp_enforces_mfa === true,
                  break_glass_emails: strings(c.break_glass_emails),
                  updated_at: strOrNull(c.updated_at),
                  last_test: lastTest ? { at: strOrNull(lastTest.at) ?? "", ok: lastTest.ok === true, message: strOrNull(lastTest.message) } : null,
                  saml: readSaml(c.saml),
              }
            : null,
        domains: (Array.isArray(raw.domains) ? raw.domains : []).map((d) => {
            const x = obj(d)
            return { id: strOrNull(x.id) ?? "", domain_name: strOrNull(x.domain_name) ?? "", status: strOrNull(x.status) ?? "", selectable: x.selectable === true }
        }),
        owner_break_glass: strOrNull(raw.owner_break_glass),
        start_url: typeof raw.start_url === "string" ? raw.start_url : "",
        // Top level and always present on an API with SAML (config.saml.sp read too, for safety)
        sp: readSp(raw.sp) ?? readSp(saml.sp),
    }
}

export function readSsoDiscovery(value: unknown): SsoDiscovery {
    const raw = inEnvelope(value)
    if (raw.sso !== true) return NO_SSO
    const org = raw.org && typeof raw.org === "object" ? obj(raw.org) : null
    return {
        sso: true,
        required: raw.required === true,
        org: org ? { id: strOrNull(org.id) ?? "", name: strOrNull(org.name) ?? "" } : null,
        provider: raw.provider === "saml" ? "saml" : raw.provider === "oidc" ? "oidc" : null,
        preset: preset(raw.preset),
        start_url: strOrNull(raw.start_url),
    }
}

/** Where the SSO button goes: the API's start URL, back to this host (only a host: the API fixes the path). */
export function ssoStartHref(startUrl: string, host: string): string {
    return `${startUrl}${startUrl.includes("?") ? "&" : "?"}return_host=${encodeURIComponent(host)}`
}

/** The button's name for a preset ("Sign in with Okta"); generic / SAML fall back to the organization's name or "SSO". */
export const PRESET_NAMES: Record<SsoPreset, string> = {
    okta: "Okta",
    entra: "Microsoft",
    google: "Google Workspace",
    auth0: "Auth0",
    keycloak: "Keycloak",
    generic: "SSO",
}
