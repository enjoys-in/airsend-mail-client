// ============================================================================
// The dialogs a mail action can need before it runs (pick a folder, a project,
// a snooze time…). mail-actions opens them; MailActionDialogs (mounted once
// by SpotToolbar) renders the open one.
// ============================================================================

import { create } from "zustand";
import type { GetAllMailsPayload } from "@/lib/types/mail.interface";

export type MailDialog =
  /** Pick the folder for a move / move_all */
  | { kind: "move"; action: "move" | "move_all"; ids: string[]; currentFolder: string }
  /** Pick when snoozed mail comes back */
  | { kind: "snooze"; ids: string[]; currentFolder: string }
  /** "Not spam": move to the inbox, and maybe always allow the senders or their domains */
  | { kind: "unspam"; ids: string[]; currentFolder: string }
  /** Confirm blocking the senders (or their whole domains) of these mails */
  | { kind: "block"; domain: boolean; ids: string[]; currentFolder: string }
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
