import { GetAllMailsPayload } from '@/lib/types/mail.interface'
import { MailBoxListAPIResponse, MailLablesType } from '@/lib/types/MailBoxListResponse.interface'
import { QuotaResponse } from '@/lib/types/QuotaResponse'
import { create } from 'zustand'




type Mailbox = (Omit<MailBoxListAPIResponse, "type"> & { type: MailLablesType.MAILBOX })[]
type Labels = (Omit<MailBoxListAPIResponse, "type"> & { type: MailLablesType.LABEL })[]
type Folders = (Omit<MailBoxListAPIResponse, "type"> & { type: MailLablesType.FOLDER })[]

export type SharedMailboxRole = "read" | "manage" | "send_as";

export interface SharedMailboxFolder {
    id: number;
    email: string;
    path: string;
    title: string;
    type: string;
    color: string | null;
    special_use: string | null;
    is_system: boolean;
    /** A sub-folder's parent folder (mail_folders.id); absent at the top level. */
    parent_id?: number | null;
    unread_count: number;
    total_count: number;
}

export interface SharedMailboxItem {
    id: string;
    owner_email: string;
    name: string;
    type: string;
    domain_name: string;
    role: SharedMailboxRole;
    scope_type: "mailbox" | "folders";
    folder_ids: number[] | null;
    /** Who shared it (address and display name), when the API says. */
    shared_by?: string | null;
    shared_by_name?: string | null;
    folders: SharedMailboxFolder[];
    unread_count: number;
}
interface State {
    loading: boolean
    setLoading: (loading: boolean) => void

    quota: QuotaResponse | null
    setQuota: (storage: QuotaResponse | null) => void

    error: string | null
    setError: (error: string | null) => void

    selected_mailbox: string | null
    setSelectedMailbox: (name: string | null) => void

    all_mailbox: Mailbox
    setAllMailbox: (list: Mailbox) => void

    all_folders: Folders | null
    setAllFolders: (list: Folders | null) => void

    all_labels: Labels | null
    setAllLabels: (list: Labels | null) => void

    config: Record<string, any>
    setConfig: (config: Record<string, any>) => void

    openConfigDialog: boolean
    setOpenConfigDialog: (input: boolean) => void

    active_profile: { id: string, name: string, quota: number, usage: number, }
    setActiveProfile: (profile: { id: string, name: string, quota: number, usage: number, }) => void

    today_meetings: { title: string, start_time: string, end_time: string }[]
    setTodayMeetings: (meetings: { title: string, start_time: string, end_time: string }) => void

    mailboxes: { name: string }[]
    setMailboxes: (mailboxes: { name: string }) => void

    selectedMail: GetAllMailsPayload & Record<string, any> | null
    setSelectedMail: (id: Record<string, any> & GetAllMailsPayload) => void

    checkedItems: string[]
    setCheckedItems: (items: string[]) => void

    lables: { name: string; color: string, isActive: boolean, id: string }[]
    setLables: (items: { name: string; color: string, isActive: boolean, id: string }) => void

    all_emails: GetAllMailsPayload[] | null
    setAllEmails: (list: GetAllMailsPayload[]) => void

    sharedMailboxes: SharedMailboxItem[]
    setSharedMailboxes: (list: SharedMailboxItem[]) => void

    activeSharedMailbox: string | null
    activeSharedRole: SharedMailboxRole | null
    setActiveSharedMailbox: (email: string | null, role?: SharedMailboxRole | null) => void
}
// devtools((set) => ({
//     selectedMail: null,
//     setSelectedMail: (id) => set({ selectedMail: id }),
//     selectedMailIndex: 0,
//     setSelectedMailIndex: (index) => set({ selectedMailIndex: index }),
// }))
export const useMailStore = create<State>()((set) => ({
    loading: false,
    setLoading: (loading) => set({ loading }),

    selectedMail: null,
    setSelectedMail: (id) => set({ selectedMail: id }),

    checkedItems: [],
    setCheckedItems: (items) => set({ checkedItems: items }),

    lables: [],
    setLables: (items) => set(state => ({ lables: [...state.lables, items] })),

    mailboxes: [],
    setMailboxes: (mailboxe) => set(state => ({ mailboxes: [...state.mailboxes, mailboxe] })),

    active_profile: { id: "", name: "", quota: 0, usage: 0 },
    setActiveProfile: (profile) => set({ active_profile: profile }),

    today_meetings: [],
    setTodayMeetings: (meetings) => set(state => ({ today_meetings: [...state.today_meetings, meetings] })),

    openConfigDialog: false,
    setOpenConfigDialog: (input) => set({ openConfigDialog: input }),

    config: {},
    setConfig: (config) => set({ config }),

    error: null,
    setError: (error) => set({ error }),

    selected_mailbox: null,
    setSelectedMailbox: (name) => set({ selected_mailbox: name }),

    all_mailbox: [],
    setAllMailbox: (list) => set({ all_mailbox: list }),

    all_emails: null,
    setAllEmails: (list) => set({ all_emails: list }),

    quota: null,
    setQuota: (quota) => set({ quota }),

    all_folders: null,
    setAllFolders: (list) => set({ all_folders: list }),

    all_labels: null,
    setAllLabels: (list) => set({ all_labels: list }),

    sharedMailboxes: [],
    setSharedMailboxes: (list) => set({ sharedMailboxes: list }),

    activeSharedMailbox: null,
    activeSharedRole: null,
    setActiveSharedMailbox: (email, role = null) =>
        set({ activeSharedMailbox: email, activeSharedRole: email ? role : null }),
})
)