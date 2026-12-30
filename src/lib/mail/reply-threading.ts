// The threading headers of a reply (RFC 5322 §3.6.4): In-Reply-To is the parent's Message-ID, References the
// parent's References (or its In-Reply-To) followed by its Message-ID. They must be the real header values: the app
// keeps a shortened id per mail (message_id / uid: the part before "@", letters, digits and dashes only), which no
// other mail program recognises, so a reply carrying it starts a new conversation at the recipient's.
// No app imports: tested on its own (reply-threading.test.ts).

export interface ReplyThreading {
  inReplyTo?: string;
  references: string[];
  thread_id?: string;
}

/** The parent's own headers, as parsed from the original message. */
export interface ParentHeaders {
  messageId?: string | null;
  inReplyTo?: string | null;
  references?: string | string[] | null;
}

/** At most this many References: the first (the conversation's start) and the newest ones (RFC 5322 allows trimming). */
const MAX_REFERENCES = 20;

/** The <message-id> tokens of a header value. */
export function messageIds(value: string | string[] | null | undefined): string[] {
  const text = Array.isArray(value) ? value.join(" ") : String(value ?? "");
  return text.match(/<[^<>\s]+>/g) ?? [];
}

export function replyThreading(
  parent: ParentHeaders | null,
  stored: { uid?: string | null; references?: string | string[] | null; thread_id?: string | null },
): ReplyThreading {
  const thread_id = stored.thread_id || undefined;
  const own = messageIds(parent?.messageId)[0];
  if (!own) {
    // The original isn't readable: the stored values, as before
    const refs = Array.isArray(stored.references) ? stored.references : stored.references ? [stored.references] : [];
    const chain = [...refs, stored.uid].filter((r): r is string => Boolean(r));
    return { inReplyTo: stored.uid || undefined, references: chain, thread_id };
  }
  const ancestors = messageIds(parent?.references);
  const chain = [...(ancestors.length > 0 ? ancestors : messageIds(parent?.inReplyTo)), own];
  const unique = [...new Set(chain)];
  const references = unique.length > MAX_REFERENCES ? [unique[0], ...unique.slice(-(MAX_REFERENCES - 1))] : unique;
  return { inReplyTo: own, references, thread_id };
}
