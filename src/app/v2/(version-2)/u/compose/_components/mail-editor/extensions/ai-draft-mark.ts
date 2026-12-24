import { Mark, mergeAttributes } from "@tiptap/core";
import { AI_DRAFT_MARK } from "@/lib/mail/editor/email-serializer";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    aiDraft: {
      /** Accepts every AI suggestion in the document: the text stays, the marking goes. */
      acceptAllAiDrafts: () => ReturnType;
      /** Deletes every piece of text still marked as an AI suggestion. */
      rejectAllAiDrafts: () => ReturnType;
    };
  }
}

/**
 * Marks text the AI wrote until the writer accepts it. It only exists while editing: the email
 * serializer drops it, so accepted or not, nothing of it reaches the recipient's markup.
 */
export const AiDraftMark = Mark.create({
  name: AI_DRAFT_MARK,
  inclusive: false,
  excludes: "",

  parseHTML() {
    return [{ tag: "span[data-ai-draft]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes, { "data-ai-draft": "", title: "Written by AI: review it, then accept" }), 0];
  },

  addCommands() {
    return {
      acceptAllAiDrafts:
        () =>
        ({ tr, state, dispatch }) => {
          const type = state.schema.marks[AI_DRAFT_MARK];
          if (dispatch) tr.removeMark(0, state.doc.content.size, type);
          return true;
        },
      rejectAllAiDrafts:
        () =>
        ({ tr, state, dispatch }) => {
          const type = state.schema.marks[AI_DRAFT_MARK];
          const ranges: { from: number; to: number }[] = [];
          state.doc.descendants((node, pos) => {
            if (node.isText && type.isInSet(node.marks)) ranges.push({ from: pos, to: pos + node.nodeSize });
          });
          if (dispatch) {
            for (const r of ranges.reverse()) tr.delete(r.from, r.to);
          }
          return true;
        },
    };
  },
});
