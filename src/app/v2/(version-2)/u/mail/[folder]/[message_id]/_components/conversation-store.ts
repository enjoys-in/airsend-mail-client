"use client";

// ============================================================================
// The conversation on screen (GET /mail-thread/:id), shared by the thread view
// (conversation.tsx, which loads it) and the header's top bar (client-display,
// mail-action-bar), which say "conversation" when it has more than one message.
// A message acted on alone (its own toolbar) leaves it here, not the server's copy.
// ============================================================================

import { create } from "zustand";
import type { GetAllMailsPayload } from "@/lib/types/mail.interface";

interface ConversationState {
    /** The opened mail whose conversation `messages` is */
    openedId: string | null;
    /** Oldest first; null while it loads or when it could not be loaded */
    messages: GetAllMailsPayload[] | null;
    load: (openedId: string, messages: GetAllMailsPayload[] | null) => void;
    /** Messages taken out of the view (deleted, moved) */
    remove: (ids: string[]) => void;
    /** Changes to messages still shown (star, read, flag) */
    patch: (ids: string[], changes: Partial<GetAllMailsPayload>) => void;
    /** Bumped after an action on the whole conversation that leaves it open (star, flag): it loads again */
    reloadKey: number;
    reload: () => void;
}

export const useConversationStore = create<ConversationState>((set) => ({
    openedId: null,
    messages: null,
    reloadKey: 0,
    reload: () => set((s) => ({ reloadKey: s.reloadKey + 1 })),
    load: (openedId, messages) => set({ openedId, messages }),
    remove: (ids) =>
        set((s) => {
            const gone = new Set(ids);
            return { messages: s.messages?.filter((m) => !gone.has(m.message_id)) ?? null };
        }),
    patch: (ids, changes) =>
        set((s) => {
            const touched = new Set(ids);
            return { messages: s.messages?.map((m) => (touched.has(m.message_id) ? { ...m, ...changes } : m)) ?? null };
        }),
}));

/** How many messages the opened mail's conversation shows (1 while it loads or when it is alone). */
export function useConversationSize(openedId: string): number {
    return useConversationStore((s) => (s.openedId === openedId && s.messages ? s.messages.length : 1));
}
