export interface IAdmin {
    mid: string;
    email: string;
    name: string;
    role: ROLE_TYPE;
    picture: string | null
}
export interface UserWorkspace {
    id: string;
    name: string;
    scopes: string[];
}
export interface UserAppGrant {
    enabled: boolean;
    org_enabled: boolean;
    role: string | null;
}
export interface UserAuthz {
    org_id: string;
    roles: Record<string, string | null>;
    apps?: Record<string, UserAppGrant>;
    /** The organization's switches without roles (h-panel › Directory): booking pages. Absent (an older API): on. */
    toggles?: { booking?: boolean };
}
export interface AccountPlanInfo {
    plan: "free" | "paid" | "org";
    is_under_org: boolean;
    is_free_plan: boolean;
    max_aliases: number | null;
    footer_locked: boolean;
    default_footer_enabled: boolean;
    /** An organization member: what their admin lets them do by themselves (max_aliases above is their allowance). */
    org_limits?: OrgMailboxLimits;
}
export interface OrgMailboxLimits {
    aliases_allowed: boolean;
    /** null = unlimited */
    max_aliases: number | null;
    forwarding_allowed: boolean;
    catch_all_allowed: boolean;
    /** Send mail merges (default off). Absent (an older API): allowed. */
    mail_merge_allowed?: boolean;
    /** Send a follow-up automatically when nobody replied (default on); reminders are never limited. */
    auto_follow_up_allowed?: boolean;
}
export interface UserOrgSummary {
    id: number;
    name: string;
    title?: string | null;
    logo?: string | null;
}
export interface IUser {
    mid: string;
    email: string;
    domain_name: string;
    tenant_name: string;
    name: string;
    role: ROLE_TYPE;
    avatar_url?: string | null;
    org_role?: string | null;
    permissions?: string[];
    authz?: UserAuthz | null;
    external_email?: string | null;
    account_origin?: string | null;
    plan_info?: AccountPlanInfo | null;
    hasOrgs: UserOrgSummary | string | null;
    workspace?: UserWorkspace | null;
}
export enum ROLE {
    USER = "USER",
    GUEST = "GUEST",
    ADMIN = "ADMIN"
}
interface BaseAuthState {
    isLoggedIn: boolean;
}
export interface UserAuthState extends BaseAuthState {
    user: IUser | null;
}
export interface AdminAuthState extends BaseAuthState {
    user: IAdmin | null;
}
export type ROLE_TYPE = keyof typeof ROLE