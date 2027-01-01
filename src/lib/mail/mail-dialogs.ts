// ============================================================================
// The dialogs a mail action can need before it runs (pick a folder, a project,
// a snooze time…). mail-actions opens them; MailActionDialogs (mounted once
// by SpotToolbar) renders the open one.
// ============================================================================

import { create } from "zustand";
import type { GetAllMailsPayload } from "@/lib/types/mail.interface";

/** How a dialog's action reaches, and what follows it, when it is not a list row's (one message of a conversation). */
export interface MailDialogScope {
  /** false: only these messages, in currentFolder (runMailAction's whole_thread) */
  wholeThread?: false;
  /** The rows the ids are, when they may not be in the list on screen */
  mails?: GetAllMailsPayload[];
  /** After the mail left its folder: in place of going back to the list */
  onMoved?: () => void;
}

export type MailDialog =
  /** Pick the folder for a move / move_all */
  | ({ kind: "move"; action: "move" | "move_all"; ids: string[]; currentFolder: string } & MailDialogScope)
  /** Pick when snoozed mail comes back */
  | ({ kind: "snooze"; ids: string[]; currentFolder: string } & MailDialogScope)
  /** "Not spam": move to the inbox, and maybe always allow the senders or their domains */
  | ({ kind: "unspam"; ids: string[]; currentFolder: string } & MailDialogScope)
  /** Block the senders of these mails, or their whole domains (the user picks) */
  | ({ kind: "block"; ids: string[]; currentFolder: string } & MailDialogScope)
  /** Pick the project a task is created in */
  | { kind: "add_to_tasks"; mail: GetAllMailsPayload; folder: string };

interface MailDialogState {
  dialog: MailDialog | null;
  open: (dialog: MailDialog) => void;
  close: () => void;
}

export const useMailDialogStore = create<MailDialogState>((set) => ({
  dialog: null,
  open: (dialog) => set({ dialog }),
  close: () => set({ dialog: null }),
}));
