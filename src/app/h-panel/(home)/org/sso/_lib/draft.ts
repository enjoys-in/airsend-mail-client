import type { SsoPreset, SsoProvider, SsoSamlInput, SsoSettings, SsoSettingsInput } from "@/lib/types/sso"

/** Where the SAML IdP's values come from: its metadata URL, pasted metadata XML, or typed in. */
export type SamlSource = "url" | "xml" | "manual"

/** The form of the settings page (unsaved values). The toggles (on, require, MFA) save on their own. */
export interface SsoDraft {
    provider: SsoProvider
    preset: SsoPreset
    issuer: string
    client_id: string
    /** A new secret typed in ("" = keep the saved one). */
    client_secret: string
    /** The secret field is open (no secret saved yet, or "Replace secret"). */
    replacingSecret: boolean
    /** Remove the saved secret on save. */
    clearSecret: boolean
    scopes: string
    allowed_domain_ids: string[]
    break_glass_emails: string[]
    saml: {
        source: SamlSource
        metadata_url: string
        metadata_xml: string
        entity_id: string
        sso_url: string
        /** New PEM certificates ("" = keep the saved ones). */
        certs_pem: string
        sign_requests: boolean
        email_attribute: string
    }
}

const DEFAULT_SCOPES = "openid email profile"

export function draftFrom(s: SsoSettings): SsoDraft {
    const c = s.config
    const saml = c?.saml
    return {
        provider: c?.provider ?? "oidc",
        preset: c?.preset ?? "okta",
        issuer: c?.issuer ?? "",
        client_id: c?.client_id ?? "",
        client_secret: "",
        replacingSecret: !c?.has_client_secret,
        clearSecret: false,
        scopes: c?.scopes ?? DEFAULT_SCOPES,
        allowed_domain_ids: c?.allowed_domain_ids ?? [],
        break_glass_emails: c?.break_glass_emails ?? [],
        saml: {
            source: saml?.idp_metadata_url ? "url" : saml?.idp_entity_id ? "manual" : "url",
            metadata_url: saml?.idp_metadata_url ?? "",
            metadata_xml: "",
            entity_id: saml?.idp_entity_id ?? "",
            sso_url: saml?.idp_sso_url ?? "",
            certs_pem: "",
            sign_requests: saml?.sign_requests ?? false,
            email_attribute: saml?.email_attribute ?? "",
        },
    }
}

/** The PEM certificates in a pasted text; a bare base64 body is wrapped as one. */
export function parsePemCerts(text: string): string[] {
    const found = text.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g)
    if (found?.length) return found.map((c) => c.trim())
    const body = text.replace(/\s+/g, "")
    if (!body) return []
    const lines = body.match(/.{1,64}/g) ?? []
    return [`-----BEGIN CERTIFICATE-----\n${lines.join("\n")}\n-----END CERTIFICATE-----`]
}

const sameList = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join("\n") === [...b].sort().join("\n")

/**
 * The PUT body for what changed (omitted = unchanged, as the API reads it). The first save sends everything the form
 * has. `{}` means nothing to save.
 */
export function inputFrom(d: SsoDraft, s: SsoSettings): SsoSettingsInput {
    const c = s.config
    const first = !c
    const out: SsoSettingsInput = {}
    if (first || d.provider !== c.provider) out.provider = d.provider
    if (!sameList(d.allowed_domain_ids, c?.allowed_domain_ids ?? []) || (first && d.allowed_domain_ids.length)) out.allowed_domain_ids = d.allowed_domain_ids
    const glass = d.break_glass_emails.map((e) => e.trim().toLowerCase()).filter(Boolean)
    if (!sameList(glass, c?.break_glass_emails ?? []) || (first && glass.length)) out.break_glass_emails = glass

    if (d.provider === "oidc") {
        const issuer = d.issuer.trim()
        const clientId = d.client_id.trim()
        const scopes = d.scopes.trim()
        if (first || d.preset !== c.preset) out.preset = d.preset
        if (first || issuer !== (c.issuer ?? "")) out.issuer = issuer
        if (first || clientId !== (c.client_id ?? "")) out.client_id = clientId
        if (scopes && scopes !== (c?.scopes ?? DEFAULT_SCOPES)) out.scopes = scopes
        if (d.clearSecret) out.client_secret = null
        else if (d.client_secret.trim()) out.client_secret = d.client_secret.trim()
        return out
    }

    // SAML
    const saved = c?.saml
    const saml: SsoSamlInput = { sign_requests: d.saml.sign_requests }
    let changed = first || c.provider !== "saml" || !saved
    if (d.saml.sign_requests !== (saved?.sign_requests ?? false)) changed = true
    const attr = d.saml.email_attribute.trim()
    if (attr) saml.email_attribute = attr
    if (attr !== (saved?.email_attribute ?? "")) changed = true
    if (d.saml.source === "url") {
        const url = d.saml.metadata_url.trim()
        if (url) saml.idp_metadata_url = url
        if (url !== (saved?.idp_metadata_url ?? "")) changed = true
    } else if (d.saml.source === "xml") {
        if (d.saml.metadata_xml.trim()) {
            saml.idp_metadata_xml = d.saml.metadata_xml.trim()
            changed = true
        }
    } else {
        saml.idp_entity_id = d.saml.entity_id.trim()
        saml.idp_sso_url = d.saml.sso_url.trim()
        if (saml.idp_entity_id !== (saved?.idp_entity_id ?? "") || saml.idp_sso_url !== (saved?.idp_sso_url ?? "")) changed = true
    }
    const certs = parsePemCerts(d.saml.certs_pem)
    if (certs.length) {
        saml.idp_certs = certs
        changed = true
    }
    if (changed) out.saml = saml
    return out
}

/** What still keeps the form from saving (shown under Save), or null. */
export function draftProblem(d: SsoDraft, s: SsoSettings): string | null {
    if (d.provider === "oidc") {
        if (!d.issuer.trim()) return "Enter the issuer URL."
        if (!/^https:\/\//i.test(d.issuer.trim())) return "The issuer must start with https://."
        if (!d.client_id.trim()) return "Enter the client ID."
        return null
    }
    const saved = s.config?.provider === "saml" ? s.config.saml : null
    if (d.saml.source === "url" && !d.saml.metadata_url.trim() && !saved?.idp_metadata_url) return "Enter the IdP metadata URL."
    if (d.saml.source === "url" && d.saml.metadata_url.trim() && !/^https:\/\//i.test(d.saml.metadata_url.trim())) return "The metadata URL must start with https://."
    if (d.saml.source === "xml" && !d.saml.metadata_xml.trim() && !saved) return "Paste the IdP metadata XML."
    if (d.saml.source === "manual") {
        if (!d.saml.entity_id.trim()) return "Enter the IdP entity ID."
        if (!/^https:\/\//i.test(d.saml.sso_url.trim())) return "Enter the IdP sign-in (SSO) URL, starting with https://."
        if (!parsePemCerts(d.saml.certs_pem).length && !saved?.idp_certs.length) return "Paste the IdP's signing certificate."
    }
    return null
}

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
