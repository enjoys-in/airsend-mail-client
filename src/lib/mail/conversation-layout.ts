// How the conversation view lays out a conversation's messages (oldest first). No app imports: tested on its own.
//
// Expanded: the mail that was opened, those unread when the conversation opened, and any the user opens. The others
// are one line each (sender, date, first words). In a long conversation the first mail and the last two always
// show; two or more one-line messages in between collapse into "N older messages", until that is pressed.

export type ConversationItem<T> =
  | { kind: "message"; message: T; expanded: boolean }
  | { kind: "more"; count: number };

/** The mails to show expanded when a conversation opens: the opened one and the unread ones. */
export function initiallyExpanded(messages: { message_id: string; is_read?: boolean | null }[], openedId: string): Set<string> {
  return new Set(messages.filter((m) => m.message_id === openedId || !m.is_read).map((m) => m.message_id));
}

export function conversationLayout<T extends { message_id: string }>(
  messages: T[],
  expanded: ReadonlySet<string>,
  showAll: boolean,
): ConversationItem<T>[] {
  const last = messages.length - 1;
  const alwaysShown = (i: number) => showAll || i === 0 || i >= last - 1 || expanded.has(messages[i].message_id);
  const items: ConversationItem<T>[] = [];
  let hidden: T[] = [];
  const flush = () => {
    if (hidden.length >= 2) items.push({ kind: "more", count: hidden.length });
    else for (const message of hidden) items.push({ kind: "message", message, expanded: false });
    hidden = [];
  };
  messages.forEach((message, i) => {
    if (alwaysShown(i)) {
      flush();
      items.push({ kind: "message", message, expanded: expanded.has(message.message_id) });
    } else {
      hidden.push(message);
    }
  });
  flush();
  return items;
}
