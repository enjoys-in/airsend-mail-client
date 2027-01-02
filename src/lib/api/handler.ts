import axios from "axios";
import { instance } from "./api.instance";
import { clearApiCache } from "./api-cache";
import { __config } from "@/constants/config";
import { MailEventData } from "../types/update-mail-events.interface";
import { ApiResponse } from "../types";
import { MailBoxListAPIResponse, MailLablesType } from "../types/MailBoxListResponse.interface";
import type { ImapRemoteFolder, ImapServer, ImportJob } from "../types/mail-import";
import { sendAsMailbox } from "../mail/send-as";
import { clearHostSession } from "../branding/host-session";
import { readBranding, readPublicBranding, readWebDomainState, type Branding, type BrandingAssetKind, type PublicBranding, type WebDomainState } from "../branding/types";
import { readMailServicesState, type MailServicesState, type MtaStsMode } from "../types/mail-services";
import {
    unwrapResult,
    type BimiCheck,
    type BimiSaveInput,
    type BimiState,
    type CloudflareApply,
    type CloudflarePreview,
    type CloudflareRememberedToken,
    type CloudflareRequest,
    type DomainAliasesState,
} from "../types/domain-tools";
import { readAccessToken } from "./access-token";
import type { DmarcReportDetail, DmarcReportList, DmarcSummary, TlsSummary } from "../types/dmarc-reports";
import {
    NO_SSO,
    readSaml,
    readSp,
    readSsoDiscovery,
    readSsoSettings,
    type SsoAuditEntry,
    type SsoSamlInput,
    type SsoDiscovery,
    type SsoSettings,
    type SsoSettingsInput,
    type SsoTestResult,
} from "../types/sso";

const adminRoutes = (url: string) => `/api/v1/admin${url}`
/** Passwords go to the API as typed (over TLS); this header tells it not to expect the old AES form. */
const PLAIN_CREDENTIALS = { 'X-Plain-Credentials': '1' } as const

/** Names the mailbox a request is about (else the interceptor sends the one open in the sidebar). */
const mailboxHeader = (mailbox?: string) => (mailbox ? { headers: { "X-Mailbox-Email": mailbox } } : undefined)

/** POST/PUT /admin/groups body (local_part and domain_id only on create). */
export interface GroupBody {
    name: string
    description?: string | null
    kind: "static" | "dynamic"
    dynamic_source?: "org" | "domain" | null
    /** A number in the contract; an organization id that is not numeric is sent as is. */
    org_id?: number | string | null
    source_domain_id?: string | null
    members?: string[]
    allow_senders?: "anyone" | "organization" | "members"
    reply_to_group?: boolean
    enabled?: boolean
}

/** POST /folders/mark-read and /folders/empty: mails changed, counts of the folders involved, and whether the folder is done. */
export interface FolderWideResult {
    affected: number
    counts: Record<string, { total_count: number; unread_count: number; read_count?: number }>
    done: boolean
}

export class API {
    static handleLogin(data: any) {
        return axios.post(__config.APP.BASE_URL + '/api/v1/auth/login', data, {
            headers: {
                'X-App-Version': '1.0.0',
                'X-App-Name': 'Airsend',
                ...PLAIN_CREDENTIALS,
            },
            withCredentials: true
        })
    }
    static handleTempCreateMailbox(data: any) {
        return axios.post(__config.APP.BASE_URL + '/api/v1/temp', data, {
            headers: {
                'X-App-Version': '1.0.0',
                'X-App-Name': 'Airsend',
            }
        })
    }
    /**
     * The signed-in user's Apple configuration profile (Mail on iPhone, iPad and Mac: IMAP/SMTP settings for their own
     * address, no password inside). Not through `instance`: a 401 here (e.g. an expired session on a docs page) must
     * only hide the button, not sign the visitor out and redirect. Rejects with the axios error (404: older API).
     */
    static async getAppleMailProfile(): Promise<Blob> {
        const token = readAccessToken()
        const { data } = await axios.get<Blob>(__config.APP.BASE_URL + '/api/v1/mail-apps/apple.mobileconfig', {
            responseType: 'blob',
            withCredentials: true,
            headers: {
                'X-App-Version': '1.0.0',
                'X-App-Name': 'AirSend',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
        })
        return data
    }
    static getWebPushKey() {
        return instance.get<ApiResponse<{ publicKey: string | null }>>("/api/v1/webpush/public-key")
    }
    static subcribeWebPush(data: any) {
        return instance.post("/api/v1/subscribe", data)
    }
    static unsubscribeWebPush(endpoint: string) {
        return instance.delete("/api/v1/subscribe", { data: { endpoint } })
    }
    static handleLogout() {
        void clearApiCache()
        // On a custom webmail address the session is this host's own cookie: the API's logout can't clear it.
        // Dropped after the answer (the request itself still needs it); a no-op on AirSend's hosts.
        return instance.post('/api/v1/auth/logout').then((res) => {
            if (res.data?.success) clearHostSession()
            return res
        })
    }
    static handleAdminLogout() {
        void clearApiCache()
        return instance.get('/api/v1/auth/admin/logout')
    }
    static checkUserName(username: string) {
        return instance.get('/api/v1/check-username?username=' + username)
    }
    /**
     * The conversation of a mail: { thread_id, thread_count, unread_count, messages } (oldest first, no content).
     * `mailbox`: the mailbox the mail is in (own address or a shared one).
     */
    static getMailThread(id: string, mailbox?: string | null) {
        return instance.get(`/api/v1/mail-thread/${encodeURIComponent(id)}`, mailbox ? { headers: { "X-Mailbox-Email": mailbox } } : undefined)
    }
    static getSingleMailData(id: string) {
        return instance.get(`/api/v1/get-mail/${id}`)
    }
    /** `mailbox`: the mailbox whose list this is (own address or a shared one), whatever mailbox the tab has open. */
    static getAllMailData(query: string = "", mailbox?: string | null) {
        return instance.get(`/api/v1/get-mails${query}`, mailbox ? { headers: { "X-Mailbox-Email": mailbox } } : undefined)
    }

    static handleGoogleLogin() {
        return instance.get('/api/v1/oauth2/google/connect')
    }
    static handleGoogleCallback(code: string, state: string) {
        const query = new URLSearchParams({ code, state })
        return instance.get('/api/v1/oauth2/google/callback?' + query.toString(), { withCredentials: true })
    }
    /** h-panel sign-in by email: mails a one-time code and link (10 minutes). */
    static requestAdminEmailCode(email: string) {
        return instance.post('/api/v1/auth/admin/email/request', { email })
    }
    /** h-panel sign-in by email: the code typed in, or the token from the emailed link. */
    static verifyAdminEmailLogin(body: { email: string; code: string } | { token: string }) {
        return instance.post('/api/v1/auth/admin/email/verify', body, { withCredentials: true })
    }
    /** h-panel sign-up by email: a new address's profile, with the sign-up token verify answered. */
    static completeAdminEmailSignup(body: { signup_token: string; name: string; accept_terms: boolean }) {
        return instance.post('/api/v1/auth/admin/email/complete', body, { withCredentials: true })
    }

    // DOMAIN
    static handleGetAllDomains(url: string = "") {
        return instance.get(adminRoutes("/domains" + url))
    }
    static handleGetAllDomain(url: string = "") {
        return this.handleGetAllDomains(url)
    }
    static addNewDomain(data: any) {
        return instance.post(adminRoutes("/domain"), data)
    }
    static verifyDomain(domainId: string) {
        return instance.get(adminRoutes(`/verify-records/${domainId}`))
    }
    static getSingleDomain(domainId: string) {
        return instance.get(adminRoutes(`/domain/${domainId}`))
    }
    static updateDomain(domainId: string, data: any) {
        return instance.patch(adminRoutes(`/domain/${domainId}`), data)
    }
    static deleteDomain(domainId: string) {
        return instance.delete(adminRoutes(`/domain/${domainId}`))
    }
    /** Removes every log of one domain (the admin must own it). */
    static handleClearDomainLogs(domainId: string) {
        return instance.delete(adminRoutes(`/domain/logs/${domainId}`))
    }

    static verifyDomainOwnership(domainId: string) {
        return instance.get(adminRoutes(`/verify-domain-ownership/${domainId}`))
    }

    static claimDomainOwnership(domainId: string) {
        return instance.get(adminRoutes(`/claim-domain-ownership/${domainId}`))
    }

    // BLOCKED IPs - Global
    static getGlobalBlockedIPs() { return instance.get(adminRoutes('/blocked-ips')) }
    static removeGlobalBlockedIP(ip: string) { return instance.delete(adminRoutes(`/blocked-ips/${encodeURIComponent(ip)}`)) }
    static purgeGlobalBlockedIPs() { return instance.delete(adminRoutes('/blocked-ips')) }

    // BLOCKED IPs - Per Domain
    static getDomainBlockedIPs(domain?: string) { return instance.get(adminRoutes(`/blocked-ips/domains${domain ? `?domain=${domain}` : ''}`)) }
    static unblockDomainIP(domain: string, ip: string) { return instance.delete(adminRoutes('/blocked-ips/domains'), { data: { domain, ip } }) }
    static purgeDomainBlockedIPs(domain: string) { return instance.delete(adminRoutes('/blocked-ips/domains/purge'), { data: { domain } }) }

    // CORS ORIGINS (workspace server, super admin only)
    static addCorsOrigin(origin: string) { return instance.post(adminRoutes('/cors-origins'), { origin }) }
    static setCorsOriginActive(id: string, is_active: boolean) { return instance.patch(adminRoutes(`/cors-origins/${encodeURIComponent(id)}`), { is_active }) }
    static removeCorsOrigin(id: string) { return instance.delete(adminRoutes(`/cors-origins/${encodeURIComponent(id)}`)) }

    // PAID FEATURES of each h-panel admin (super admin only). Always fresh: a change shows at once.
    static paidFeatures(params: { q?: string; page?: number } = {}) {
        return instance.get(adminRoutes('/super/paid-features'), { params, cachePolicy: 'reload' })
    }
    static setPaidFeature(userId: string, feature: string, enabled: boolean) {
        return instance.patch(adminRoutes(`/super/paid-features/${encodeURIComponent(userId)}`), { feature, enabled })
    }

    // SUPER ADMIN: tenants, their domains and mailboxes (/h-panel/sp/tenants)
    static superTenants(params: { q?: string; status?: string; page?: number } = {}) {
        return instance.get(adminRoutes('/super/tenants'), { params, cachePolicy: 'reload' })
    }
    static superTenant(id: string) {
        return instance.get(adminRoutes(`/super/tenants/${encodeURIComponent(id)}`), { cachePolicy: 'reload' })
    }
    // SUPER ADMIN: every mailbox with its mail over a range and its storage (/h-panel/sp/analytics), one page or all as CSV
    static superAnalyticsMailboxes(params: Record<string, string | number | undefined>) {
        return instance.get(adminRoutes('/super/analytics/mailboxes'), { params, cachePolicy: 'reload' })
    }
    static superAnalyticsMailboxesCsv(params: Record<string, string | number | undefined>) {
        return instance.get<Blob>(adminRoutes('/super/analytics/mailboxes'), { params: { ...params, format: 'csv' }, responseType: 'blob', cachePolicy: 'no-store' })
    }
    static superCreateTenant(body: { email: string; name?: string; plan?: string }) {
        return instance.post(adminRoutes('/super/tenants'), body)
    }
    static superUpdateTenant(id: string, body: { name?: string; plan?: string }) {
        return instance.patch(adminRoutes(`/super/tenants/${encodeURIComponent(id)}`), body)
    }
    static superSetTenantStatus(id: string, status: string, reason?: string) {
        return instance.post(adminRoutes(`/super/tenants/${encodeURIComponent(id)}/status`), { status, reason })
    }
    static superDeleteTenant(id: string, confirm: string) {
        return instance.delete(adminRoutes(`/super/tenants/${encodeURIComponent(id)}`), { data: { confirm } })
    }
    /** One action on several tenants in one request (suspend, ban, activate, cleanup, delete); a result per tenant. */
    static superBulkTenants(body: {
        ids: string[]
        action: "suspend" | "ban" | "activate" | "cleanup" | "delete" | "schedule" | "unschedule"
        reason?: string
        confirm?: string
        /** schedule: what runs later, and when (ISO) */
        scheduled_action?: "delete" | "cleanup"
        at?: string
    }) {
        return instance.post(adminRoutes('/super/tenants/bulk'), body)
    }
    /** The inactivity cleanup now: every mailbox of the tenant with its mail and IMAP data (the tenant stays). */
    static superRunTenantCleanup(id: string, confirm: string) {
        return instance.post(adminRoutes(`/super/tenants/${encodeURIComponent(id)}/cleanup`), { confirm })
    }
    static superCreateMailbox(tenantId: string, body: { name: string; email: string; password: string; domain_name_id: string }) {
        return instance.post(adminRoutes(`/super/tenants/${encodeURIComponent(tenantId)}/mailboxes`), body)
    }
    static superSetDomainSuspended(domainId: string, suspended: boolean) {
        return instance.post(adminRoutes(`/super/domains/${encodeURIComponent(domainId)}/status`), { suspended })
    }
    static superDeleteDomain(domainId: string, confirm: string) {
        return instance.delete(adminRoutes(`/super/domains/${encodeURIComponent(domainId)}`), { data: { confirm } })
    }
    static superSetMailboxStatus(email: string, status: string) {
        return instance.post(adminRoutes(`/super/mailboxes/${encodeURIComponent(email)}/status`), { status })
    }
    static superResetMailboxPassword(email: string) {
        return instance.post(adminRoutes(`/super/mailboxes/${encodeURIComponent(email)}/password`))
    }
    static superDeleteMailbox(email: string) {
        return instance.delete(adminRoutes(`/super/mailboxes/${encodeURIComponent(email)}`))
    }
    static superUpdateOrg(orgId: number, body: { name?: string; title?: string; phone?: string; address?: string; report_email?: string }) {
        return instance.put(adminRoutes(`/super/orgs/${encodeURIComponent(String(orgId))}`), body)
    }
    static superDeleteOrg(orgId: number, confirm: string) {
        return instance.delete(adminRoutes(`/super/orgs/${encodeURIComponent(String(orgId))}`), { data: { confirm } })
    }

    // IMAP SERVER (super admin only): accounts and their last reconcile, resync, rebuild, settings. Always fresh.
    static imapStatus() { return instance.get(adminRoutes('/super/imap'), { cachePolicy: 'reload' }) }
    /** Without email: every account, in the background. */
    static imapResync(email?: string) { return instance.post(adminRoutes('/super/imap/resync'), email ? { email } : {}) }
    static imapRebuild(email: string) { return instance.post(adminRoutes('/super/imap/rebuild'), { email }) }
    /** Every account unloaded and loaded again as at a restart of the IMAP server, without one (runs in the background). */
    static imapReload() { return instance.post(adminRoutes('/super/imap/reload'), {}) }
    /** Merged like a PATCH: only the settings given change; null (0 for a number) puts one back to its default. */
    static setImapSettings(settings: Record<string, number | string | boolean | null>) {
        return instance.put(adminRoutes('/super/imap/settings'), settings)
    }

    // SUPPORT TICKETS (support chat; super admin only). Attachments are never cached in the browser.
    static supportTickets(params: { status?: string; q?: string; page?: number } = {}) {
        return instance.get(adminRoutes('/support/tickets'), { params, cachePolicy: 'reload' })
    }
    static supportTicket(id: string) { return instance.get(adminRoutes(`/support/tickets/${encodeURIComponent(id)}`), { cachePolicy: 'reload' }) }
    static replySupportTicket(id: string, message: string) { return instance.post(adminRoutes(`/support/tickets/${encodeURIComponent(id)}/reply`), { message }) }
    static closeSupportTicket(id: string) { return instance.post(adminRoutes(`/support/tickets/${encodeURIComponent(id)}/close`)) }
    static supportTicketAttachment(id: string, attachmentId: string) {
        return instance.get<Blob>(adminRoutes(`/support/tickets/${encodeURIComponent(id)}/attachments/${encodeURIComponent(attachmentId)}`), { responseType: 'blob', cachePolicy: 'no-store' })
    }

    // ACCOUNTS
    static handleGetAllAccounts(domain: string) {
        return instance.get(adminRoutes(`/accounts?domain=${domain}`))
    }
    static handleGetAccountSettings(account: string) {
        return instance.get(adminRoutes(`/account-settings/${account}`))
    }
    static handleUpdateAccountSettings(account: string, data: any) {
        return instance.put(adminRoutes(`/account-settings/${account}`), data)
    }
    /** The mailbox's PGP key: its version, old keys still kept, and the last key change with its progress. */
    static handleGetPgpKey(account: string) {
        return instance.get(adminRoutes(`/account-settings/${account}/pgp-key`))
    }
    /** Gives the mailbox a new PGP key; "reencrypt" moves its mail to it, "keep" leaves old mail on the old key. */
    static handleRotatePgpKey(account: string, mode: "reencrypt" | "keep") {
        return instance.post(adminRoutes(`/account-settings/${account}/pgp-key/rotate`), { mode })
    }

    // MAIL EVENTS (logs)
    static handleClearMailEvents() {
        return instance.delete(adminRoutes('/mail-events'))
    }

    /** The admin's plan, its limits and what is used. */
    static handleGetPlan() {
        return instance.get(adminRoutes(`/plan`))
    }

    // USER
    static handleAddUser(data: any) {
        return instance.post(adminRoutes(`/user`), data)
    }
    static handleGetAllUsers() {
        return instance.get(adminRoutes(`/users`))
    }
    static handleChangeUserPlan(userid: string, data: { plan: string; custom?: object }) {
        return instance.put(adminRoutes(`/user/${encodeURIComponent(userid)}/plan`), data)
    }
    static handleDeleteUser(userid: string) {
        return instance.delete(adminRoutes(`/user/${userid}`))
    }
    static handleResetPassword(userid: string,data:{
        isRandom:boolean,
        user_password:string
    }) {
        return instance.put(adminRoutes(`/reset-password/${userid}`), data, { headers: PLAIN_CREDENTIALS })
    }
    static handleCreateAPIKey(data: any) {
        return instance.post(adminRoutes(`/api-key`), data)
    }
    static handleGetAPIKeys() {
        return instance.get(adminRoutes(`/api-keys`))
    }
    static handleDeleteAPIKey(id: string) {
        return instance.delete(adminRoutes(`/api-key/${id}`),)
    }
    static generateAPiCode() {
        return instance.get(`/api/v1/client/code`)
    }
    /** Usage and limit of `mailbox` (own address or a shared one); without it, the mailbox open in the sidebar. */
    static getQuota(mailbox?: string) {
        return instance.get(`/api/v1/get-mailbox-quota`, mailboxHeader(mailbox))
    }
    // API TEST
    static sendMail(data: any) {
        return instance.post(`/api/v1/client/send`, data)
    }
    static fetchMails() {
        return instance.get(`/api/v1/client/get`)
    }
    // DRAFTS
    static saveDraft(data: { to?: string[]; cc?: string[]; bcc?: string[]; subject?: string; html?: string; message_id?: string; priority?: "high" | "normal" | "low" }) {
        return instance.post<ApiResponse<{ message_id: string; uid: string }>>(`/api/v1/draft`, data)
    }
    static updateDraft(messageId: string, data: { to?: string[]; cc?: string[]; bcc?: string[]; subject?: string; html?: string; priority?: "high" | "normal" | "low" }) {
        return instance.put<ApiResponse<{ message_id: string; uid: string }>>(`/api/v1/draft/${messageId}`, data)
    }
    static deleteDraft(messageId: string) {
        return instance.delete<ApiResponse<null>>(`/api/v1/draft/${messageId}`)
    }
    static getDrafts(query: string = "") {
        return instance.get<ApiResponse<any[]>>(`/api/v1/drafts${query}`)
    }
    // MAIL USER SETTING
    static handleGetMailUserSetting(key?: string | undefined) {
        return instance.get(`/api/v1/get-user-settings${key ? `?key=${key}` : ''}`)
    }
    static handleUpdateMailUserSetting(data: any) {
        return instance.put(`/api/v1/update-user-settings`, data)
    }
    static handleMailEvents(data: MailEventData,folder:string) {
        return instance.patch(`/api/v1/update-mail-event?current_mailbox=${folder}&timestamp=${Date.now()}`, data)
    }
    /** Total and unread of a folder. `mailbox`: whose folder it is (default: the mailbox on screen). */
    static getMailboxUnReadCount(current_mailbox: string, mailbox?: string) {
        return instance.get(
            `/api/v1/get-mail-event?current_mailbox=${current_mailbox}`,
            mailbox ? { headers: { "X-Mailbox-Email": mailbox } } : undefined,
        )
    }
    static fetchUserFolderLabels(type?: MailLablesType) {
        return instance.get<ApiResponse<MailBoxListAPIResponse[]>>(`/api/v1/get-folder-labels?type=${type}`)
    }
    /** A user folder or label; the path is derived from the title by the API. */
    static createFolder(data: { title: string; type?: "FOLDER" | "LABEL"; color?: string; parent_id?: number }, mailbox?: string) {
        return instance.post<ApiResponse<MailBoxListAPIResponse>>(`/api/v1/folders`, data, mailboxHeader(mailbox))
    }
    /** Renaming moves the path (its mails follow). */
    static updateFolder(id: number, data: { title?: string; color?: string; listed?: boolean; subscribed?: boolean }, mailbox?: string) {
        return instance.patch<ApiResponse<MailBoxListAPIResponse>>(`/api/v1/folders/${id}`, data, mailboxHeader(mailbox))
    }
    /** A folder's mails go to the trash; a label is removed from its mails. */
    static deleteFolder(id: number, mailbox?: string) {
        return instance.delete<ApiResponse<{ id: number; path: string; trashed_mails: number }>>(`/api/v1/folders/${id}`, mailboxHeader(mailbox))
    }
    /**
     * Every unread mail of a folder marked read, by path (system folders too). `mailbox`: whose folder it is,
     * named so a shared mailbox open in the sidebar is never the one changed. result.done false: call again.
     */
    static markFolderRead(folder: string, mailbox: string) {
        return instance.post<ApiResponse<FolderWideResult>>(`/api/v1/folders/mark-read`, { folder }, mailboxHeader(mailbox))
    }
    /** Every mail of a folder to the trash; in the trash, deleted for good. result.done false: call again. */
    static emptyFolder(folder: string, mailbox: string) {
        return instance.post<ApiResponse<FolderWideResult>>(`/api/v1/folders/empty`, { folder }, mailboxHeader(mailbox))
    }
    /** Unread mails of a folder per inbox category (the category tabs). `mailbox`: own address or a shared one. */
    static getMailCategoryCounts(folder: string, mailbox?: string) {
        return instance.get<ApiResponse<Record<"primary" | "promotions" | "social" | "updates", { unread: number }>>>(
            `/api/v1/mail-categories?folder=${encodeURIComponent(folder)}`,
            mailboxHeader(mailbox),
        )
    }
    /** Puts the named mails' conversations in `category` ("primary": none). */
    static setMailCategory(messageIds: string[], category: string, folder: string) {
        return instance.post<ApiResponse<{ message_ids: string[]; category: string }>>(
            `/api/v1/mail-category?current_mailbox=${encodeURIComponent(folder)}`,
            { message_id: messageIds, category },
        )
    }
    /** The mailbox's sender rules: mail from `sender` always goes to `category`. */
    static getCategoryRules() {
        return instance.get<ApiResponse<{ sender: string; category: string }[]>>(`/api/v1/mail-category-rules`)
    }
    /** Saves a sender rule; the inbox mail already there from that sender moves too (result.moved). */
    static setCategoryRule(sender: string, category: string) {
        return instance.post<ApiResponse<{ sender: string; category: string; moved: number }>>(`/api/v1/mail-category-rule`, { sender, category })
    }
    static deleteCategoryRule(sender: string) {
        return instance.delete<ApiResponse<null>>(`/api/v1/mail-category-rule?sender=${encodeURIComponent(sender)}`)
    }
    /** How to unsubscribe from a mail (its List-Unsubscribe header): one-click URL, page, or mailto. */
    static getUnsubscribeOptions(messageId: string) {
        return instance.get<ApiResponse<{
            sender: string
            one_click_url?: string
            url?: string
            mailto?: { to: string; subject: string; body: string }
        }>>(`/api/v1/mail-unsubscribe?message_id=${encodeURIComponent(messageId)}`)
    }
    /** IMAP import: the remote folders (also tests the login). */
    static importImapFolders(server: ImapServer) {
        return instance.post<ApiResponse<ImapRemoteFolder[]>>(`/api/v1/import/imap/folders`, server)
    }
    /** Queue an IMAP import; folders: remote paths, or [] for the default set. */
    static startImapImport(data: ImapServer & { folders?: string[] }) {
        return instance.post<ApiResponse<ImportJob>>(`/api/v1/import/jobs`, { provider: "imap", ...data })
    }
    static listImports() {
        return instance.get<ApiResponse<ImportJob[]>>(`/api/v1/import/jobs`)
    }
    static getImport(id: string) {
        return instance.get<ApiResponse<ImportJob>>(`/api/v1/import/jobs/${encodeURIComponent(id)}`)
    }
    static cancelImport(id: string) {
        return instance.delete<ApiResponse<ImportJob>>(`/api/v1/import/jobs/${encodeURIComponent(id)}`)
    }
    static sendMailOG(data: any) {
        // From a shared mailbox the user may send as: send in that mailbox (the server then forces its address as From)
        const mailbox = sendAsMailbox(data?.payload?.from)
        return instance.post<ApiResponse<{ uid: string, message_id: string, thread_id: string }>>(
            `/api/v1/send-mail`,
            data,
            mailbox ? { headers: { "X-Mailbox-Email": mailbox } } : undefined,
        )
    }
    static uploadFiles(data: any) {
        return instance.post(`/api/v1/attachment/upload`, data, {
            headers: {
                "Content-Type": "multipart/form-data"
            }
        })
    }
    static uploadUserAvatar(file: File) {
        const formData = new FormData()
        formData.append("avatar", file)
        return instance.post<ApiResponse<{ avatar_url: string }>>(`/api/v1/account/avatar`, formData, {
            headers: {
                "Content-Type": "multipart/form-data",
            },
        })
    }
    static deleteUserAvatar() {
        return instance.delete<ApiResponse<{ avatar_url: null }>>(`/api/v1/account/avatar`)
    }
    static uploadDelete(data: { id: string, index: string }) {
        // file_id for the current API; id/index for servers before the file-id store
        const q = new URLSearchParams({ file_id: data.id, id: data.id, index: data.index })
        return instance.get(`/api/v1/attachment/delete?${q}`)
    }

    // ORGANIZATIONS
    static getOrganizations() {
        return instance.get(adminRoutes("/organizations"))
    }
    static getOrganization(id: string) {
        return instance.get(adminRoutes(`/organization/${id}`))
    }
    static createOrganization(data: any) {
        return instance.post(adminRoutes("/organization"), data)
    }
    static updateOrganization(id: string, data: any) {
        return instance.put(adminRoutes(`/organization/${id}`), data)
    }
    static deleteOrganization(id: string) {
        return instance.delete(adminRoutes(`/organization/${id}`))
    }
    static uploadOrganizationLogo(file: File) {
        const formData = new FormData()
        formData.append("logo", file)
        return instance.post<ApiResponse<{ logo_url: string }>>(adminRoutes("/organizations/upload-logo"), formData, {
            headers: {
                "Content-Type": "multipart/form-data",
            },
        })
    }

    // MEMBERS
    static getMembers(query: string = "") {
        return instance.get(adminRoutes(`/members${query}`))
    }
    static getOrgMembers(orgId: string) {
        return instance.get(adminRoutes(`/organization/${orgId}/members`))
    }
    static inviteMember(data: any) {
        return instance.post(adminRoutes("/member"), data)
    }
    static updateMember(id: string, data: any) {
        return instance.put(adminRoutes(`/member/${id}`), data)
    }
    /** Per-service roles (Files / Tasks / Workspace) of one member; `null` for a service means "same as the org role". */
    static updateMemberServiceRoles(id: string, service_roles: Record<string, "admin" | "member" | null>) {
        return instance.put(adminRoutes(`/member/${id}`), { service_roles })
    }
    /** Seeds the roles one member is missing (Files / Tasks / Workspace); existing roles are left as they are. */
    static syncMember(id: string) {
        return instance.post(adminRoutes(`/member/${id}/sync`))
    }
    /** The same for every member (optionally only of one organization). */
    static syncMembers(orgId?: string) {
        return instance.post(adminRoutes(`/members/sync`), orgId ? { org_id: orgId } : {})
    }
    static removeMember(id: string) {
        return instance.delete(adminRoutes(`/member/${id}`))
    }

    // INVITATIONS
    static getInvitations(query: string = "") {
        return instance.get(adminRoutes(`/invitations${query}`))
    }
    static createInvitation(data: { email: string; name?: string; org_id: string | number; domain_id: string; role?: string; scopes?: string[] }) {
        return instance.post(adminRoutes("/invitations"), data)
    }
    static resendInvitation(id: string) {
        return instance.post(adminRoutes(`/invitation/${id}/resend`))
    }
    static revokeInvitation(id: string) {
        return instance.delete(adminRoutes(`/invitation/${id}`))
    }
    static verifyInvitation(token: string) {
        return instance.get(`/api/v1/invite/verify/${token}`)
    }
    static acceptInvitation(data: { token: string; password: string; name?: string }) {
        return instance.post("/api/v1/invite/accept", data)
    }

    // ROLES
    static getRoles(query: string = "") {
        return instance.get(adminRoutes(`/roles${query}`))
    }
    static getOrgRoles(orgId: string) {
        return instance.get(adminRoutes(`/organization/${orgId}/roles`))
    }
    static createRole(data: any) {
        return instance.post(adminRoutes("/role"), data)
    }
    static updateRole(id: string, data: any) {
        return instance.put(adminRoutes(`/role/${id}`), data)
    }
    static deleteRole(id: string) {
        return instance.delete(adminRoutes(`/role/${id}`))
    }

    // LOGS
    static getLogs(query: string = "") {
        return instance.get(adminRoutes(`/logs${query}`))
    }

    // DOMAIN-ORG HISTORY
    static getDomainHistory(query: string = "") {
        return instance.get(adminRoutes(`/domain-org-history${query}`))
    }

    // WILDCARD SUBDOMAINS (*.domain.tld, paid): one mailbox receives and sends for every subdomain
    static getDomainWildcard(domainId: string) {
        return instance.get(adminRoutes(`/domain/${encodeURIComponent(domainId)}/wildcard`))
    }
    static updateDomainWildcard(domainId: string, data: { enabled: boolean; mailbox?: string }) {
        return instance.put(adminRoutes(`/domain/${encodeURIComponent(domainId)}/wildcard`), data)
    }

    // CATCH-ALL: mail to an address of the domain that has no mailbox goes to one of its mailboxes
    static getDomainCatchAll(domainId: string) {
        return instance.get(adminRoutes(`/domain/${encodeURIComponent(domainId)}/catch-all`))
    }
    /** mailbox may be left out (the stored one is kept); send_as lets it also send as the caught addresses. */
    static updateDomainCatchAll(domainId: string, data: { enabled: boolean; mailbox?: string; send_as?: boolean }) {
        return instance.put(adminRoutes(`/domain/${encodeURIComponent(domainId)}/catch-all`), data)
    }

    // MAIL SERVICES of a verified domain: MTA-STS, TLS-RPT, mail-app autoconfiguration and SRV records (DNS looked up
    // on every read). A 404 (an API without the feature) rejects like any other error: callers check
    // `error.response.status === 404` and hide the section. 403: not this admin's domain.
    static async adminGetDomainMailServices(domainId: string): Promise<MailServicesState> {
        const { data } = await instance.get(adminRoutes(`/domain/${encodeURIComponent(domainId)}/mail-services`), { cachePolicy: 'no-store' })
        return readMailServicesState(data)
    }
    /** 400 { message }: another value, or the domain isn't verified. */
    static async adminSetDomainMtaStsMode(domainId: string, mode: MtaStsMode): Promise<MailServicesState> {
        const { data } = await instance.put(adminRoutes(`/domain/${encodeURIComponent(domainId)}/mail-services`), { mta_sts_mode: mode })
        return readMailServicesState(data)
    }

    // DOMAIN TOOLS (airsend-api docs/domain-tools.md): aliases, one-click DNS with Cloudflare, BIMI. Every call rejects
    // with the axios error: 404 on a read means the API has no such tool (hide it); 403: not this admin's domain;
    // 400 { message }: a sentence to show as is.

    /** The domain's aliases, the domain it is an alias of, and the domains the "Add alias" picker offers. */
    static async adminGetDomainAliases(domainId: string): Promise<DomainAliasesState> {
        const { data } = await instance.get(adminRoutes(`/domain/${encodeURIComponent(domainId)}/aliases`), { cachePolicy: 'no-store' })
        return unwrapResult<DomainAliasesState>(data)
    }
    /** Makes `aliasDomainId` an alias of `domainId` (the primary). 400 { message } when the rules refuse it. */
    static async adminAddDomainAlias(domainId: string, aliasDomainId: string): Promise<DomainAliasesState> {
        const { data } = await instance.post(adminRoutes(`/domain/${encodeURIComponent(domainId)}/aliases`), { alias_domain_id: aliasDomainId })
        return unwrapResult<DomainAliasesState>(data)
    }
    /** Mail to the alias stops being delivered at once. 404 { message: "That domain isn't an alias of this one." }. */
    static async adminRemoveDomainAlias(domainId: string, aliasDomainId: string): Promise<DomainAliasesState> {
        const { data } = await instance.delete(adminRoutes(`/domain/${encodeURIComponent(domainId)}/aliases/${encodeURIComponent(aliasDomainId)}`))
        return unwrapResult<DomainAliasesState>(data)
    }

    /** Whether a Cloudflare token is remembered for this domain (the token itself is never returned). */
    static async adminGetCloudflareDns(domainId: string): Promise<CloudflareRememberedToken> {
        const { data } = await instance.get(adminRoutes(`/domain/${encodeURIComponent(domainId)}/dns/cloudflare`), { cachePolicy: 'no-store' })
        return unwrapResult<CloudflareRememberedToken>(data)
    }
    /** What AirSend would create or change in the domain's Cloudflare zone. Nothing is written. */
    static async adminPreviewCloudflareDns(domainId: string, body: CloudflareRequest): Promise<CloudflarePreview> {
        const { data } = await instance.post(adminRoutes(`/domain/${encodeURIComponent(domainId)}/dns/cloudflare/preview`), body)
        return unwrapResult<CloudflarePreview>(data)
    }
    /** Performs the previewed actions in `action_ids` that still stand; per-record results (HTTP 200 also when some failed). */
    static async adminApplyCloudflareDns(domainId: string, body: CloudflareRequest & { action_ids: string[] }): Promise<CloudflareApply> {
        const { data } = await instance.post(adminRoutes(`/domain/${encodeURIComponent(domainId)}/dns/cloudflare/apply`), body)
        return unwrapResult<CloudflareApply>(data)
    }
    /** Deletes the remembered token of this domain. */
    static async adminForgetCloudflareDns(domainId: string): Promise<CloudflareRememberedToken> {
        const { data } = await instance.delete(adminRoutes(`/domain/${encodeURIComponent(domainId)}/dns/cloudflare`))
        return unwrapResult<CloudflareRememberedToken>(data)
    }

    /** The BIMI logo, its record and the prerequisites (DNS looked up now). */
    static async adminGetDomainBimi(domainId: string): Promise<BimiState> {
        const { data } = await instance.get(adminRoutes(`/domain/${encodeURIComponent(domainId)}/bimi`), { cachePolicy: 'no-store' })
        return unwrapResult<BimiState>(data)
    }
    /** Checks a logo against the BIMI SVG rules (with a fixed copy when it fails). Nothing is stored. */
    static async adminValidateDomainBimi(domainId: string, logo: File | string): Promise<BimiCheck> {
        const url = adminRoutes(`/domain/${encodeURIComponent(domainId)}/bimi/validate`)
        if (typeof logo === 'string') return unwrapResult<BimiCheck>((await instance.post(url, { svg: logo })).data)
        const formData = new FormData()
        formData.append("file", logo)
        const { data } = await instance.post(url, formData, { headers: { "Content-Type": "multipart/form-data" } })
        return unwrapResult<BimiCheck>(data)
    }
    /**
     * Saves the logo (or, with use_normalized, its fixed copy) and/or the VMC/CMC URL. A logo that fails the rules
     * rejects with 400 `{ message, result: BimiCheck }`.
     */
    static async adminSaveDomainBimi(domainId: string, input: BimiSaveInput): Promise<BimiState> {
        const url = adminRoutes(`/domain/${encodeURIComponent(domainId)}/bimi`)
        if (input.file) {
            const formData = new FormData()
            formData.append("file", input.file)
            if (input.use_normalized) formData.append("use_normalized", "true")
            if (input.vmc_url !== undefined) formData.append("vmc_url", input.vmc_url ?? "")
            const { data } = await instance.put(url, formData, { headers: { "Content-Type": "multipart/form-data" } })
            return unwrapResult<BimiState>(data)
        }
        const body: Record<string, unknown> = {}
        if (input.svg !== undefined) body.svg = input.svg
        if (input.use_normalized) body.use_normalized = true
        if (input.vmc_url !== undefined) body.vmc_url = input.vmc_url
        const { data } = await instance.put(url, body)
        return unwrapResult<BimiState>(data)
    }
    /** Removes the logo: its URL answers 404 from now on. */
    static async adminRemoveDomainBimi(domainId: string): Promise<BimiState> {
        const { data } = await instance.delete(adminRoutes(`/domain/${encodeURIComponent(domainId)}/bimi`))
        return unwrapResult<BimiState>(data)
    }

    // DMARC AND TLS REPORTS of a domain (airsend-api docs/dmarc-reports.md). No data is a 200 with zeros; a 404 on a read
    // means the API has no such route (hide the Reports tab). 403: not this admin's domain. 400 { message }: bad range.
    static async adminGetDmarcSummary(domainId: string, days: number): Promise<DmarcSummary> {
        const { data } = await instance.get(adminRoutes(`/domain/${encodeURIComponent(domainId)}/dmarc/summary`), { params: { days }, cachePolicy: 'no-store' })
        return unwrapResult<DmarcSummary>(data)
    }
    /** Newest range first. */
    static async adminGetDmarcReports(domainId: string, query: { days: number; page?: number; limit?: number }): Promise<DmarcReportList> {
        const { data } = await instance.get(adminRoutes(`/domain/${encodeURIComponent(domainId)}/dmarc/reports`), { params: query, cachePolicy: 'no-store' })
        return unwrapResult<DmarcReportList>(data)
    }
    /** 400 { message } when it isn't a report of this domain (reports are kept for a limited time). */
    static async adminGetDmarcReport(domainId: string, reportId: string): Promise<DmarcReportDetail> {
        const { data } = await instance.get(adminRoutes(`/domain/${encodeURIComponent(domainId)}/dmarc/reports/${encodeURIComponent(reportId)}`), { cachePolicy: 'no-store' })
        return unwrapResult<DmarcReportDetail>(data)
    }
    static async adminGetTlsReportSummary(domainId: string, days: number): Promise<TlsSummary> {
        const { data } = await instance.get(adminRoutes(`/domain/${encodeURIComponent(domainId)}/tls-reports/summary`), { params: { days }, cachePolicy: 'no-store' })
        return unwrapResult<TlsSummary>(data)
    }

    // ACCOUNT WEBHOOKS (signed HTTPS mail events, several per mailbox)
    static getWebhookEvents() { return instance.get(adminRoutes('/webhooks/events')) }
    static listWebhooks(account?: string) {
        return instance.get(adminRoutes(`/webhooks${account ? `?account=${encodeURIComponent(account)}` : ''}`))
    }
    static createWebhook(data: { account: string; name: string; url: string; events: string[]; description?: string }) {
        return instance.post(adminRoutes('/webhooks'), data)
    }
    static updateWebhook(id: string, data: Partial<{ name: string; url: string; events: string[]; description: string | null; is_active: boolean }>) {
        return instance.patch(adminRoutes(`/webhooks/${encodeURIComponent(id)}`), data)
    }
    static deleteWebhook(id: string) { return instance.delete(adminRoutes(`/webhooks/${encodeURIComponent(id)}`)) }
    static revealWebhookSecret(id: string) { return instance.get(adminRoutes(`/webhooks/${encodeURIComponent(id)}/secret`)) }
    static rotateWebhookSecret(id: string) { return instance.post(adminRoutes(`/webhooks/${encodeURIComponent(id)}/rotate-secret`)) }
    static testWebhook(id: string) { return instance.post(adminRoutes(`/webhooks/${encodeURIComponent(id)}/test`)) }
    static getWebhookDeliveries(id: string, query: { status?: string; page?: number; limit?: number } = {}) {
        const params = new URLSearchParams()
        if (query.status) params.set('status', query.status)
        if (query.page) params.set('page', String(query.page))
        if (query.limit) params.set('limit', String(query.limit))
        const qs = params.toString()
        return instance.get(adminRoutes(`/webhooks/${encodeURIComponent(id)}/deliveries${qs ? `?${qs}` : ''}`))
    }
    static getWebhookDelivery(id: string, deliveryId: string) {
        return instance.get(adminRoutes(`/webhooks/${encodeURIComponent(id)}/deliveries/${encodeURIComponent(deliveryId)}`))
    }
    static redeliverWebhookDelivery(id: string, deliveryId: string) {
        return instance.post(adminRoutes(`/webhooks/${encodeURIComponent(id)}/deliveries/${encodeURIComponent(deliveryId)}/redeliver`))
    }
    static redeliverFailedWebhookDeliveries(id: string) {
        return instance.post(adminRoutes(`/webhooks/${encodeURIComponent(id)}/deliveries/redeliver-failed`))
    }
    static clearWebhookDeliveries(id: string, status?: string) {
        return instance.delete(adminRoutes(`/webhooks/${encodeURIComponent(id)}/deliveries${status ? `?status=${encodeURIComponent(status)}` : ''}`))
    }

    // WORKSPACE
    static toggleWorkspace(data: { domain_id: string; enabled: boolean }) {
        return instance.patch(adminRoutes("/workspace/toggle"), data)
    }
    static getWorkspace(domainId: string) {
        return instance.get(adminRoutes(`/workspace/${domainId}`))
    }
    static addWorkspaceMembers(data: { domain_id: string; members: { email: string; scopes?: string[] }[] }) {
        return instance.post(adminRoutes("/workspace/members"), data)
    }
    static updateWorkspaceMemberScopes(memberId: number, data: { scopes: string[] }) {
        return instance.patch(adminRoutes(`/workspace/members/${memberId}`), data)
    }
    static removeWorkspaceMember(memberId: number) {
        return instance.delete(adminRoutes(`/workspace/members/${memberId}`))
    }

    // SHARED MAILBOXES (User + Independent Domain)
    static getSharedMailboxes() {
        return instance.get('/api/v1/shared-mailboxes')
    }
    static listMailboxShares(ownerEmail?: string) {
        return instance.get(`/api/v1/mailbox-shares${ownerEmail ? `?owner_email=${encodeURIComponent(ownerEmail)}` : ''}`)
    }
    static createMailboxShare(data: { owner_email?: string; invitee_email: string; invitee_name?: string; role: string; scope_type: string; folder_ids?: number[] | null }) {
        return instance.post('/api/v1/mailbox-shares', data)
    }
    static updateMailboxShare(shareId: string, data: { role?: string; scope_type?: string; folder_ids?: number[] | null; status?: string }) {
        return instance.patch(`/api/v1/mailbox-shares/${shareId}`, data)
    }
    static deleteMailboxShare(shareId: string) {
        return instance.delete(`/api/v1/mailbox-shares/${shareId}`)
    }
    static revokeSharedInvite(inviteId: string) {
        return instance.delete(`/api/v1/mailbox-shares/invite/${inviteId}`)
    }
    static verifySharedInvite(token: string) {
        return axios.get(__config.APP.BASE_URL + `/api/v1/shared-mailbox/invite/verify/${encodeURIComponent(token)}`, {
            headers: {
                'X-App-Version': '1.0.0',
                'X-App-Name': 'Airsend',
            },
        })
    }
    static acceptSharedInvite(data: { token: string; name?: string; password?: string }) {
        return axios.post(__config.APP.BASE_URL + '/api/v1/shared-mailbox/invite/accept', data, {
            headers: {
                'X-App-Version': '1.0.0',
                'X-App-Name': 'Airsend',
            },
        })
    }

    // ADMIN: DISTRIBUTION GROUPS (team@domain: mail goes to every member, who sees only the group address)
    static adminListGroups() {
        return instance.get(adminRoutes('/groups'), { cachePolicy: 'reload' })
    }
    static adminGetGroup(id: string) {
        return instance.get(adminRoutes(`/groups/${encodeURIComponent(id)}`), { cachePolicy: 'reload' })
    }
    /** Who a group would include: dynamic (an organization or a domain) or static (the given addresses, checked). */
    static adminPreviewGroup(params: { kind: 'static' | 'dynamic'; dynamic_source?: 'org' | 'domain'; org_id?: number | string; domain_id?: string; members?: string }) {
        return instance.get(adminRoutes('/groups/preview'), { params, cachePolicy: 'reload' })
    }
    static adminCreateGroup(body: GroupBody & { local_part: string; domain_id: string }) {
        return instance.post(adminRoutes('/groups'), body)
    }
    static adminUpdateGroup(id: string, body: Partial<GroupBody>) {
        return instance.put(adminRoutes(`/groups/${encodeURIComponent(id)}`), body)
    }
    static adminDeleteGroup(id: string) {
        return instance.delete(adminRoutes(`/groups/${encodeURIComponent(id)}`))
    }

    // ADMIN: EXCHANGE SHARED MAILBOXES & NATIVE CASBIN AD DIRECTORY
    static adminListSharedMailboxes(domainId?: string) {
        return instance.get(adminRoutes(`/shared-mailboxes${domainId ? `?domain_id=${encodeURIComponent(domainId)}` : ''}`))
    }
    static adminCreateSharedMailbox(data: { email: string; name: string; domain_id: string; members?: any[] }) {
        return instance.post(adminRoutes('/shared-mailboxes'), data)
    }
    static adminDeleteSharedMailbox(email: string) {
        return instance.delete(adminRoutes(`/shared-mailboxes/${encodeURIComponent(email)}`))
    }
    static adminGetMailboxFolders(email: string) {
        return instance.get(adminRoutes(`/shared-mailboxes/${encodeURIComponent(email)}/folders`))
    }
    static adminListMailboxShares(email: string) {
        return instance.get(adminRoutes(`/shared-mailboxes/${encodeURIComponent(email)}/shares`))
    }
    static adminAddMailboxShare(email: string, data: { invitee_email: string; invitee_name?: string; role: string; scope_type: string; folder_ids?: number[] | null }) {
        return instance.post(adminRoutes(`/shared-mailboxes/${encodeURIComponent(email)}/shares`), data)
    }
    static adminUpdateMailboxShare(shareId: string, data: { role?: string; scope_type?: string; folder_ids?: number[] | null; status?: string }) {
        return instance.patch(adminRoutes(`/shared-mailboxes/shares/${shareId}`), data)
    }
    static adminRemoveMailboxShare(shareId: string) {
        return instance.delete(adminRoutes(`/shared-mailboxes/shares/${shareId}`))
    }
    static adminRevokeShareInvitation(inviteId: string) {
        return instance.delete(adminRoutes(`/shared-mailboxes/invitations/${inviteId}`))
    }
    static adminListDirectoryUsers(origin?: string) {
        return instance.get(adminRoutes(`/directory/users${origin ? `?origin=${encodeURIComponent(origin)}` : ''}`))
    }
    static adminUpdateDirectoryUserApps(userId: string, service_roles: Record<string, string | null>) {
        return instance.put(adminRoutes(`/directory/users/${userId}/apps`), { service_roles })
    }
    static adminUpdateDirectoryUserSecurity(userId: string, policy: { change_on_first_login?: boolean; passkey_enabled?: boolean; mfa_enforced?: boolean }) {
        return instance.put(adminRoutes(`/directory/users/${userId}/security`), policy)
    }
    static adminGetOrgApps(orgId: string) {
        return instance.get(adminRoutes(`/organization/${orgId}/apps`))
    }
    static adminUpdateOrgApps(orgId: string, apps: Record<string, boolean>) {
        return instance.put(adminRoutes(`/organization/${orgId}/apps`), { apps })
    }
    /** The organization's security rules for all its mailboxes: two-factor required, passkeys allowed. */
    static adminGetOrgSecurity(orgId: string) {
        return instance.get(adminRoutes(`/organization/${orgId}/security`), { cachePolicy: 'reload' })
    }
    static adminUpdateOrgSecurity(orgId: string, policy: { require_mfa?: boolean; passkeys_allowed?: boolean }) {
        return instance.put(adminRoutes(`/organization/${orgId}/security`), policy)
    }

    // CUSTOM WEBMAIL ADDRESS + LOGIN BRANDING (h-panel > Organization > Webmail address)
    // Each answer is read into its full shape (bare or in the { success, result } envelope). A 404 (an API without
    // the feature) rejects like any other error: callers check `error.response.status === 404` and hide the feature.
    /** The organization's webmail address, its DNS check, suggestions, plan and branding. */
    static async adminGetOrgWebDomain(orgId: string): Promise<WebDomainState> {
        const { data } = await instance.get(adminRoutes(`/organization/${orgId}/web-domain`), { cachePolicy: 'no-store' })
        return readWebDomainState(data)
    }
    /** Sets (or changes) the address. 400 { message }: invalid, not under a verified domain of this organization, or taken. */
    static async adminSetOrgWebDomain(orgId: string, hostname: string): Promise<WebDomainState> {
        const { data } = await instance.put(adminRoutes(`/organization/${orgId}/web-domain`), { hostname })
        return readWebDomainState(data)
    }
    /** Checks the CNAME again now. */
    static async adminVerifyOrgWebDomain(orgId: string): Promise<WebDomainState> {
        const { data } = await instance.post(adminRoutes(`/organization/${orgId}/web-domain/verify`))
        return readWebDomainState(data)
    }
    /** Removes the address (it stops working at once). 204. */
    static adminRemoveOrgWebDomain(orgId: string) {
        return instance.delete(adminRoutes(`/organization/${orgId}/web-domain`))
    }

    // SINGLE SIGN-ON of an organization's mailboxes (airsend-api docs/sso.md). The owner only (403 "You can't manage
    // this organization."); not configured is a 200 with `configured: false`; a 404 means the API has no such route.
    // 400 { message }: a sentence to show; 403 on save without the plan; 502 when the IdP can't be reached.
    static async adminGetOrgSso(orgId: string): Promise<SsoSettings> {
        const { data } = await instance.get(adminRoutes(`/organization/${encodeURIComponent(orgId)}/sso`), { cachePolicy: 'no-store' })
        return readSsoSettings(data)
    }
    static async adminSaveOrgSso(orgId: string, input: SsoSettingsInput): Promise<SsoSettings> {
        const { data } = await instance.put(adminRoutes(`/organization/${encodeURIComponent(orgId)}/sso`), input)
        return readSsoSettings(data)
    }
    /** Password sign-in works again at once. */
    static async adminDeleteOrgSso(orgId: string): Promise<SsoSettings> {
        const { data } = await instance.delete(adminRoutes(`/organization/${encodeURIComponent(orgId)}/sso`))
        return readSsoSettings(data)
    }
    /**
     * `{}` tests the saved settings; `{ issuer }` an OIDC issuer before saving; `{ provider: "saml", saml }` SAML settings
     * before saving (merged over the saved ones). 200 also when a check fails (see `ok`).
     */
    static async adminTestOrgSso(orgId: string, body: { issuer?: string; provider?: "oidc" | "saml"; saml?: SsoSamlInput } = {}): Promise<SsoTestResult> {
        const { data } = await instance.post(adminRoutes(`/organization/${encodeURIComponent(orgId)}/sso/test`), body)
        const result = unwrapResult<SsoTestResult & { saml?: unknown; sp?: unknown }>(data)
        return { ...result, saml: readSaml(result?.saml), sp: readSp(result?.sp) }
    }
    /** Newest first; `before` (an entry id) pages back. */
    static async adminGetOrgSsoAudit(orgId: string, query: { limit?: number; before?: string } = {}): Promise<SsoAuditEntry[]> {
        const { data } = await instance.get(adminRoutes(`/organization/${encodeURIComponent(orgId)}/sso/audit`), { params: query, cachePolicy: 'no-store' })
        const result = unwrapResult<{ entries?: SsoAuditEntry[] }>(data)
        return Array.isArray(result?.entries) ? result.entries : []
    }
    /** Saves the login look (only the fields given). 403 for `hide_powered_by: true` unless the plan allows it. */
    static async adminUpdateOrgBranding(orgId: string, branding: Partial<Branding>): Promise<Branding> {
        const { data } = await instance.put(adminRoutes(`/organization/${orgId}/branding`), branding)
        return readBranding(data && typeof data === "object" && "result" in data ? (data as { result: unknown }).result : data)
    }
    /** Uploads a logo, banner or favicon (2 MB; PNG, JPEG, SVG, WebP; favicon also ICO) and answers its URL. */
    static async adminUploadOrgBrandingAsset(orgId: string, kind: BrandingAssetKind, file: File): Promise<string> {
        const formData = new FormData()
        formData.append("file", file)
        formData.append("kind", kind)
        const { data } = await instance.post(adminRoutes(`/organization/${orgId}/branding/upload`), formData, {
            headers: { "Content-Type": "multipart/form-data" },
        })
        const url = data?.url ?? data?.result?.url
        if (typeof url !== "string" || !url) throw new Error(data?.message || "The upload answered no URL")
        return url
    }
    /**
     * The login look of a custom webmail address (no auth, no cookies), or null when the host isn't one (404) or on
     * any error. Never call it on AirSend's own hosts (lib/branding/own-hosts.ts).
     */
    static async getPublicBranding(host: string): Promise<PublicBranding | null> {
        try {
            const { data } = await axios.get(__config.APP.BASE_URL + '/api/v1/public/branding', {
                params: { host },
                headers: { 'X-App-Name': 'AirSend' },
                timeout: 5000,
            })
            return readPublicBranding(data)
        } catch {
            return null
        }
    }

    // V2 USER PASSKEY & TOTP (Not h-panel)
    static getMfaStatus() {
        return instance.get('/api/v1/security/mfa')
    }
    static setupTotp() {
        return instance.post('/api/v1/security/totp/setup')
    }
    static enableTotp(code: string) {
        return instance.post('/api/v1/security/totp/enable', { code })
    }
    static disableTotp(code: string) {
        return instance.post('/api/v1/security/totp/disable', { code })
    }
    static updateSelfSecurityPolicy(policy: { passkey_enabled?: boolean }) {
        return instance.put('/api/v1/security/policy', policy)
    }
    static changeSelfPassword(data: { current_password: string; new_password: string }) {
        return instance.post('/api/v1/security/change-password', data, { headers: PLAIN_CREDENTIALS })
    }
    static passkeyRegisterOptions() {
        return instance.post('/api/v1/security/passkey/register/options')
    }
    static passkeyRegisterVerify(data: { challenge_id: string; credential: any; device_name?: string }) {
        return instance.post('/api/v1/security/passkey/register/verify', data)
    }
    static deletePasskey(id: string) {
        return instance.delete(`/api/v1/security/passkey/${encodeURIComponent(id)}`)
    }
    static verifyTotpLogin(data: { mfa_token: string; code: string }) {
        return axios.post(__config.APP.BASE_URL + '/api/v1/auth/totp/verify-login', data, {
            headers: {
                'X-App-Version': '1.0.0',
                'X-App-Name': 'Airsend',
            },
            withCredentials: true,
        })
    }
    static completeTotpSetupLogin(data: { mfa_token: string; code: string }) {
        return axios.post(__config.APP.BASE_URL + '/api/v1/auth/totp/complete-setup-login', data, {
            headers: {
                'X-App-Version': '1.0.0',
                'X-App-Name': 'Airsend',
            },
            withCredentials: true,
        })
    }
    static forceChangePassword(data: { change_token: string; new_password: string }) {
        return axios.post(__config.APP.BASE_URL + '/api/v1/auth/force-change-password', data, {
            headers: {
                'X-App-Version': '1.0.0',
                'X-App-Name': 'Airsend',
                ...PLAIN_CREDENTIALS,
            },
            withCredentials: true,
        })
    }
    static passkeyLoginOptions(email?: string) {
        return axios.post(__config.APP.BASE_URL + '/api/v1/auth/passkey/login/options', { email }, {
            headers: {
                'X-App-Version': '1.0.0',
                'X-App-Name': 'Airsend',
            },
            withCredentials: true,
        })
    }
    static passkeyLoginVerify(data: { challenge_id: string; credential: any }) {
        return axios.post(__config.APP.BASE_URL + '/api/v1/auth/passkey/login/verify', data, {
            headers: {
                'X-App-Version': '1.0.0',
                'X-App-Name': 'Airsend',
            },
            withCredentials: true,
        })
    }

    /**
     * Sign-in page: does this address's domain (or this custom webmail host) sign in with single sign-on? Always 200 on
     * the API; any failure here (older API, network) means "no SSO", so the password form stays as it is.
     */
    static async discoverSso(query: { email: string } | { host: string }): Promise<SsoDiscovery> {
        try {
            const { data } = await axios.get(__config.APP.BASE_URL + '/api/v1/public/sso/discover', {
                params: query,
                headers: { 'X-App-Name': 'AirSend' },
                timeout: 5000,
            })
            return readSsoDiscovery(data)
        } catch {
            return NO_SSO
        }
    }
    /**
     * The one-time code from /v2/sso/callback for the normal sign-in answer (session, TOTP step or MFA setup), exactly
     * like POST /auth/login. Credentialed (the API sets its access_token cookie for airsend.in); the browser sends this
     * page's Origin, which must be the one the sign-in started from. Resolves with 400 / 401 bodies too.
     */
    static exchangeSsoCode(code: string) {
        return axios.post(__config.APP.BASE_URL + '/api/v1/auth/sso/exchange', { code }, {
            headers: {
                'X-App-Version': '1.0.0',
                'X-App-Name': 'Airsend',
            },
            withCredentials: true,
            validateStatus: (status) => status < 500,
        })
    }

    // CALDEV PRESENCE
    static getCaldevPresence() {
        return instance.get('/api/v1/presence/caldev')
    }
    static updateCaldevPresence(data: { status: "in_call" | "in_meeting" | "online" | "available"; call_id?: string; title?: string }) {
        return instance.post('/api/v1/presence/caldev', data)
    }
}

