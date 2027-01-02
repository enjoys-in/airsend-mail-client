import type { SsoPreset, SsoProvider, SsoSamlInput, SsoSamlState, SsoSettings, SsoSettingsInput } from "@/lib/types/sso"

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

    // SAML: only what the owner entered or changed (an omitted field keeps its stored value; switching provider keeps
    // the other protocol's settings on the API, so nothing of SAML's is sent unless it was touched here)
    if (first || d.preset !== c.preset) out.preset = d.preset
    const saml = samlChanges(d, c?.provider === "saml" ? c.saml : null)
    if (Object.keys(saml).length) out.saml = saml
    return out
}

/**
 * The SAML fields that differ from the stored ones. Metadata (URL or XML) fills entity ID, SSO URL and certificates on
 * the API; certificates are sent only when pasted (the API never returns their PEM).
 */
export function samlChanges(d: SsoDraft, saved: SsoSamlState | null): SsoSamlInput {
    const s = d.saml
    const out: SsoSamlInput = {}
    if (s.source === "url") {
        const url = s.metadata_url.trim()
        if (url && url !== (saved?.idp_metadata_url ?? "")) out.idp_metadata_url = url
    } else if (s.source === "xml") {
        if (s.metadata_xml.trim()) out.idp_metadata_xml = s.metadata_xml.trim()
    } else {
        const entity = s.entity_id.trim()
        const sso = s.sso_url.trim()
        if (entity && entity !== (saved?.idp_entity_id ?? "")) out.idp_entity_id = entity
        if (sso && sso !== (saved?.idp_sso_url ?? "")) out.idp_sso_url = sso
        const certs = parsePemCerts(s.certs_pem)
        if (certs.length) out.idp_certs = certs
    }
    // Left out until changed: on a first save the API turns it on itself when the IdP's metadata asks for it
    if (s.sign_requests !== (saved?.sign_requests ?? false)) out.sign_requests = s.sign_requests
    const attr = s.email_attribute.trim()
    if (attr !== (saved?.email_attribute ?? "")) out.email_attribute = attr || null
    return out
}

/** POST /sso/test body: SAML settings not saved yet are tested as entered (merged over the saved ones by the API). */
export function testBodyFrom(d: SsoDraft, s: SsoSettings): { issuer?: string; provider?: SsoProvider; saml?: SsoSamlInput } {
    const c = s.config
    if (d.provider === "oidc") {
        const issuer = d.issuer.trim()
        return issuer && (!c || c.provider !== "oidc" || issuer !== (c.issuer ?? "")) ? { provider: "oidc", issuer } : {}
    }
    const saml = samlChanges(d, c?.provider === "saml" ? c.saml : null)
    if (c?.provider === "saml" && !Object.keys(saml).length) return {}
    return { provider: "saml", saml }
}

/** What still keeps the form from saving (shown under Save), or null. */
export function draftProblem(d: SsoDraft, s: SsoSettings): string | null {
    if (d.provider === "oidc") {
        if (!d.issuer.trim()) return "Enter the issuer URL."
        if (!/^https:\/\//i.test(d.issuer.trim())) return "The issuer must start with https://."
        if (!d.client_id.trim()) return "Enter the client ID."
        return null
    }
    const saml = samlChanges(d, s.config?.provider === "saml" ? s.config.saml : null)
    if (d.saml.source === "url" && d.saml.metadata_url.trim() && !/^https:\/\//i.test(d.saml.metadata_url.trim())) return "The metadata URL must start with https://."
    if (d.saml.source === "manual" && d.saml.sso_url.trim() && !/^https:\/\//i.test(d.saml.sso_url.trim())) return "The IdP sign-in (SSO) URL must start with https://."
    // Nothing saved at all yet: the first SAML save needs the IdP (the API explains anything else)
    if (!s.config && !saml.idp_metadata_url && !saml.idp_metadata_xml && !(saml.idp_entity_id && saml.idp_sso_url && saml.idp_certs?.length)) {
        return "Enter your IdP's SAML metadata (URL or XML), or its entity ID, sign-in URL and signing certificate."
    }
    return null
}

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
