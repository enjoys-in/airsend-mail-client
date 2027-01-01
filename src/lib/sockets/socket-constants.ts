export enum SocketEventConstants {

  WARNING = "@@WARNING",
  ERROR = "@@ERROR",
  INFO = "@@INFO",
  OFFER = "@@OFFER",
  BANNED = "@@BANNED",

  ServerClosed = "@@ServerClosed",
  ServerStarted = "@@ServerStarted",

  REGISTER_CLIENT = "@@REGISTER_CLIENT",
  REGISTER_REJECTED = "@@REGISTER_REJECTED",
  NEW_MAIL_RECEIVED = "@@NEW_MAIL_RECEIVED",
  DELIVERED = "@@DELIVERED",
  REJECTED = "@@REJECTED",
  MAIL_USAGED = "@@MAIL_USAGE",
  SENT_MAIL = "@@SENT_MAIL",

  UPLOAD_PROGRESS = "@@UPLOAD_PROGRESS",
  UPLOAD_COMPLETE = "@@UPLOAD_COMPLETE",
  UPLOAD_ERROR = "@@UPLOAD_ERROR",

  CALDEV_PRESENCE = "@@CALDEV_PRESENCE",
  ACCOUNT_REVOKED = "@@ACCOUNT_REVOKED",
  AUTHZ_UPDATED = "@@AUTHZ_UPDATED",
  SHARED_MAILBOX_UPDATED = "@@SHARED_MAILBOX_UPDATED",
  /** {email, message_ids[]} or {email, message_ids: [], all: true}: mails deleted for good */
  MAIL_PURGED = "mail.purged",
  /** Follow-ups ({id}): a list change, a reminder that came (with subject and to), a reply, the auto message sent or failed */
  FOLLOW_UP_CHANGED = "follow_up.changed",
  FOLLOW_UP_DUE = "follow_up.due",
  FOLLOW_UP_REPLIED = "follow_up.replied",
  FOLLOW_UP_SENT = "follow_up.sent",
  FOLLOW_UP_FAILED = "follow_up.failed",
  /** Mail merges ({id}): a status change, a batch sent */
  MAIL_MERGE_CHANGED = "mail_merge.changed",
  MAIL_MERGE_PROGRESS = "mail_merge.progress",
}
export enum SOCKET_ROOMS {
  GLOBAL = "GLOBAL::SEND:MAILBOX",
  USER_ROOM = "USER_ROOM::"
}



