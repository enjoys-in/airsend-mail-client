import type { SsoPreset } from "@/lib/types/sso"

/**
 * The identity providers the OIDC form knows (airsend-api docs/sso.md "Register AirSend at your identity provider"):
 * the issuer to expect, a value to prefill when it is the same for everyone, and where to register AirSend.
 */
export interface PresetInfo {
    value: SsoPreset
    label: string
    issuerPlaceholder: string
    /** Prefilled into an empty issuer (the same for every customer). */
    issuerValue?: string
    /** Issuer hint under the field. */
    issuerHelp: string
    /** Steps at the provider, in order. The redirect URI is shown next to them. */
    steps: string[]
    /** Enabling needs a client secret (public clients aren't possible). */
    secretRequired: boolean
}

export const PRESETS: PresetInfo[] = [
    {
        value: "okta",
        label: "Okta",
        issuerPlaceholder: "https://your-org.okta.com/oauth2/default",
        issuerHelp: "https://<your-org>.okta.com (org authorization server) or https://<your-org>.okta.com/oauth2/default (custom).",
        steps: [
            "Admin console → Applications → Create App Integration → OIDC – OpenID Connect, Web Application.",
            "Sign-in redirect URI: the redirect URI below. Client authentication: Client secret (you may tick Require PKCE).",
            "Assign the users or groups, then copy the client ID and secret here.",
        ],
        secretRequired: true,
    },
    {
        value: "entra",
        label: "Microsoft Entra ID",
        issuerPlaceholder: "https://login.microsoftonline.com/<tenant id>/v2.0",
        issuerHelp: "Your tenant's issuer with the Directory (tenant) ID; common and organizations are refused.",
        steps: [
            "Entra admin center → App registrations → New registration, Accounts in this organizational directory only.",
            "Redirect URI, platform Web: the redirect URI below. Certificates & secrets → New client secret (copy the Value).",
            "Token configuration → Add optional claim → ID → email and xms_edov (Entra sends no email_verified).",
            "API permissions: Microsoft Graph delegated openid, email, profile. Client ID = Application (client) ID.",
        ],
        secretRequired: true,
    },
    {
        value: "google",
        label: "Google Workspace",
        issuerPlaceholder: "https://accounts.google.com",
        issuerValue: "https://accounts.google.com",
        issuerHelp: "Always https://accounts.google.com.",
        steps: [
            "Google Cloud console (a project of your Workspace) → APIs & Services → OAuth consent screen: User type Internal.",
            "Credentials → Create credentials → OAuth client ID → Web application; Authorized redirect URI: the redirect URI below.",
            "Only addresses on the domains you pick below can sign in, whatever Google allows.",
        ],
        secretRequired: true,
    },
    {
        value: "auth0",
        label: "Auth0",
        issuerPlaceholder: "https://your-tenant.eu.auth0.com/",
        issuerHelp: "https://<tenant>.<region>.auth0.com/ with the trailing slash, as Auth0 writes it, or your custom domain.",
        steps: [
            "Applications → Create Application → Regular Web Applications.",
            "Allowed Callback URLs: the redirect URI below. Advanced Settings → OAuth → JSON Web Token Signature Algorithm: RS256.",
            "Make sure users' e-mails are verified.",
        ],
        secretRequired: true,
    },
    {
        value: "keycloak",
        label: "Keycloak",
        issuerPlaceholder: "https://sso.example.com/realms/your-realm",
        issuerHelp: "https://<keycloak host>/realms/<realm>.",
        steps: [
            "Realm → Clients → Create client: OpenID Connect, Client authentication On, Standard flow on.",
            "Valid redirect URIs: the redirect URI below. Credentials tab → client secret.",
            "Users need Email verified. A Keycloak on a private network needs SSO_ALLOW_PRIVATE_IDP on the AirSend API.",
        ],
        secretRequired: false,
    },
    {
        value: "generic",
        label: "Other (OpenID Connect)",
        issuerPlaceholder: "https://idp.example.com",
        issuerHelp: "The issuer's base URL, without /.well-known/openid-configuration.",
        steps: [
            "Any provider with discovery, the authorization code flow and PKCE S256, and RS/PS/ES-signed ID tokens with email and email_verified.",
            "Register a web application with the redirect URI below and scopes openid email profile.",
        ],
        secretRequired: false,
    },
]

export const presetInfo = (value: SsoPreset | null | undefined): PresetInfo => PRESETS.find((p) => p.value === value) ?? PRESETS[PRESETS.length - 1]

/** The audit log's events, in words. */
export const AUDIT_EVENTS: Record<string, string> = {
    settings_created: "Settings created",
    settings_updated: "Settings changed",
    settings_deleted: "Settings deleted",
    secret_changed: "Client secret changed",
    test: "Connection tested",
    sign_in: "Signed in with SSO",
    sign_in_failed: "SSO sign-in failed",
    break_glass_sign_in: "Break-glass password sign-in",
    password_refused: "Password sign-in refused",
}

/** The sign-in error codes (?error= and the exchange's `code`), in words. */
export const SIGN_IN_ERRORS: Record<string, string> = {
    access_denied: "cancelled or refused at the identity provider",
    expired: "took too long, used twice, or another browser",
    sso_off: "single sign-on was turned off",
    idp_error: "the identity provider couldn't be reached or refused the code",
    invalid_token: "the ID token failed a check",
    email_not_verified: "the e-mail isn't verified at the identity provider",
    no_email: "the identity provider sent no e-mail",
    domain_not_allowed: "the e-mail's domain isn't one of the SSO domains",
    no_mailbox: "no such mailbox",
    account_unavailable: "the mailbox can't sign in (shared, blocked, suspended, deleted or inactive)",
    sso_failed: "something else went wrong",
    exchange: "the sign-in code couldn't be used",
}

/** SAML apps at the providers the form knows (docs/sso.md "SAML 2.0 apps"); `preset` is a UI hint only for SAML. */
export interface SamlPresetInfo {
    value: Extract<SsoPreset, "okta" | "entra" | "google" | "generic">
    label: string
    steps: string[]
    /** Which IdP detail to give AirSend. */
    source: "url" | "xml" | "manual"
}

export const SAML_PRESETS: SamlPresetInfo[] = [
    {
        value: "okta",
        label: "Okta",
        steps: [
            "Admin Console → Applications → Create App Integration → SAML 2.0.",
            "Single sign-on URL: the ACS URL (keep “Use this for Recipient URL and Destination URL” ticked). Audience URI (SP Entity ID): the entity ID.",
            "Name ID format EmailAddress, Application username Email. Advanced: Response and Assertion Signed, RSA-SHA256, Assertion Encryption Unencrypted.",
            "Assign the users or groups, then copy the Metadata URL from the Sign On tab here.",
        ],
        source: "url",
    },
    {
        value: "entra",
        label: "Microsoft Entra ID",
        steps: [
            "Entra admin center → Enterprise applications → New application → Create your own application (non-gallery) → Single sign-on → SAML.",
            "Identifier (Entity ID): the entity ID. Reply URL (ACS URL): the ACS URL (or upload AirSend's metadata file).",
            "Unique User Identifier (Name ID): user.mail, format Email address. Token encryption off.",
            "Assign users and groups, then copy the App Federation Metadata Url here.",
        ],
        source: "url",
    },
    {
        value: "google",
        label: "Google Workspace",
        steps: [
            "Admin console → Apps → Web and mobile apps → Add app → Add custom SAML app.",
            "Download the IdP metadata (Google has no metadata URL) and paste it here.",
            "ACS URL: the ACS URL. Entity ID: the entity ID. Name ID format EMAIL, Name ID Basic Information › Primary email.",
            "Turn User access on for the organizational units or groups.",
        ],
        source: "xml",
    },
    {
        value: "generic",
        label: "Other (SAML 2.0)",
        steps: [
            "Create a SAML 2.0 app (Keycloak, Auth0, JumpCloud, OneLogin, ADFS…) with the ACS URL and entity ID above, or import AirSend's metadata.",
            "NameID: the user's mailbox address in the EmailAddress format, or send it as an attribute and enter its name below.",
            "Sign the response or the assertion with RSA; don't encrypt the assertion. Then give AirSend the IdP's metadata, or its entity ID, sign-in URL and certificate.",
        ],
        source: "url",
    },
]

export const samlPresetInfo = (value: SsoPreset | null | undefined): SamlPresetInfo =>
    SAML_PRESETS.find((p) => p.value === value) ?? SAML_PRESETS[SAML_PRESETS.length - 1]
