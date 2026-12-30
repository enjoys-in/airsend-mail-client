import PostalMime from "postal-mime";
import { loadRawMail } from "./load-raw-mail";
import { replyThreading, type ReplyThreading } from "./reply-threading";

/**
 * The threading of a reply to `mail` (reply-threading), from the real headers of its original message: loaded
 * through the mail cache (the opened mail is already there) and only its header section parsed. When the original
 * can't be read, the stored values, as before.
 */
export async function replyThreadingFor(mail: {
  message_id: string;
  uid?: string | null;
  references?: string | string[] | null;
  thread_id?: string | null;
}): Promise<ReplyThreading> {
  try {
    const raw = await loadRawMail(mail.message_id);
    const end = raw.search(/\r?\n\r?\n/);
    const headers = end >= 0 ? raw.slice(0, end) : raw;
    const parsed = await PostalMime.parse(`${headers}\r\n\r\n`);
    return replyThreading({ messageId: parsed.messageId, inReplyTo: parsed.inReplyTo, references: parsed.references }, mail);
  } catch {
    return replyThreading(null, mail);
  }
}
