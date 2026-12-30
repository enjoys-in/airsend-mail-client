// The question "open this link?" between a mail's link guard (confirm-links) and the dialog that asks it
// (components/mail/LinkConfirmDialog). No app imports: tested on its own (link-confirm.test.ts).

export interface PendingLink {
  /** The address the link goes to. */
  href: string;
  /** What the mail shows as the link (its text), to compare with where it goes. */
  text: string;
}

let pending: PendingLink | null = null;
let hosts = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

/** The link waiting for an answer, for the dialog (useSyncExternalStore). */
export const linkConfirm = {
  get: (): PendingLink | null => pending,
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** Whether a dialog is mounted to ask. */
  hosted: (): boolean => hosts > 0,
  /** The dialog is mounted (returns its unmount). */
  host(): () => void {
    hosts += 1;
    return () => {
      hosts -= 1;
    };
  },
  ask(link: PendingLink): void {
    pending = link;
    emit();
  },
  close(): void {
    pending = null;
    emit();
  },
};

/** Opens a web address in a new tab, without giving it this page (noopener). */
export function openInNewTab(href: string): void {
  window.open(href, "_blank", "noopener,noreferrer");
}

/**
 * When the text of a link is itself a web address on another site than the link goes to (a common phishing trick):
 * that site's host. Otherwise null.
 */
export function misleadingHost(text: string, href: string): string | null {
  const shown = text.trim().match(/^(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?:[/:?#]\S*)?$/i)?.[1];
  if (!shown) return null;
  let actual: string;
  try {
    actual = new URL(href).hostname;
  } catch {
    return null;
  }
  const bare = (h: string) => h.toLowerCase().replace(/^www\./, "");
  return bare(shown) === bare(actual) ? null : shown.toLowerCase();
}
