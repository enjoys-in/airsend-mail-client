export enum MailLablesType {
    ALL="ALL",
    FOLDER = "FOLDER",
    LABEL = "LABEL",
    CATEGORY = "CATEGORY",
    MAILBOX = "MAILBOX",
}
export interface ListResponse {
    path: string;
    name: string;
    delimiter: string;
    listed: boolean;
    subscribed: boolean;
    status: boolean;
    type: MailLablesType
}
export type MailBoxListResponse = {
    total_count: number;
    unseen_count: number;

} & ListResponse

export type MailBoxListAPIResponse = {
    id: number
    path: string
    title: string
    delimiter: string
    listed: boolean
    subscribed: boolean
    status: MailLablesType
    type: string
    is_system: boolean
    is_deleted: boolean
    created_at: Date
    updated_at: Date
    deleted_at: Date
    color: any
    /** A sub-folder's parent folder (mail_folders.id), null at the top level. */
    parent_id?: number | null
    parent_path?: string | null
} & {
    total_count: number;
    unread_count: number;
    read_count: number;
} 
