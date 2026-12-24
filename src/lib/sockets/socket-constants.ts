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
}
export enum SOCKET_ROOMS {
  GLOBAL = "GLOBAL::SEND:MAILBOX",
  USER_ROOM = "USER_ROOM::"
}



