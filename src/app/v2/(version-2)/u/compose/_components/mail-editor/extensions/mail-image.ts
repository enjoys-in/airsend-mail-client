import Image from "@tiptap/extension-image";
import type { Editor } from "@tiptap/core";

/** File id in an upload's preview address (…/attachment/preview/<uuid>[/name]). */
const PREVIEW_ID = /\/attachment\/preview\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:[/?#]|$)/i;

/**
 * Inline image with resize handles. `uploadId` ties an image that is still uploading (shown from a
 * blob: URL) to its upload, so the hosted address can replace it once the server has the file.
 */
export const MailImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      // Server file id of an uploaded image: sent as an inline (cid:) part.
      fileId: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-file-id") || PREVIEW_ID.exec(el.getAttribute("src") ?? "")?.[1] || null,
        renderHTML: (attrs) => (attrs.fileId ? { "data-file-id": attrs.fileId } : {}),
      },
      uploadId: {
        default: null,
        parseHTML: () => null,
        renderHTML: (attrs) => (attrs.uploadId ? { "data-upload-id": attrs.uploadId } : {}),
      },
    };
  },
}).configure({
  inline: true,
  allowBase64: true,
  resize: {
    enabled: true,
    directions: ["bottom-right", "bottom-left", "top-right", "top-left"],
    minWidth: 40,
    minHeight: 24,
    alwaysPreserveAspectRatio: true,
  },
});

/** Position of the image placeholder for `uploadId`, if it is still in the document. */
export function findUploadingImage(editor: Editor, uploadId: string): number | null {
  let found: number | null = null;
  editor.state.doc.descendants((node, pos) => {
    if (found !== null) return false;
    if (node.type.name === "image" && node.attrs.uploadId === uploadId) found = pos;
    return true;
  });
  return found;
}

/** Swaps an uploading image's blob: address for the hosted one and records its file id. */
export function finishImageUpload(editor: Editor, uploadId: string, src: string, fileId: string) {
  const pos = findUploadingImage(editor, uploadId);
  if (pos === null) return;
  const node = editor.state.doc.nodeAt(pos);
  if (!node) return;
  const previous = node.attrs.src as string;
  editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, src, fileId, uploadId: null }).setMeta("addToHistory", false));
  if (previous?.startsWith("blob:")) URL.revokeObjectURL(previous);
}

/** Removes the placeholder of an upload that failed or was cancelled. */
export function dropImageUpload(editor: Editor, uploadId: string) {
  const pos = findUploadingImage(editor, uploadId);
  if (pos === null) return;
  const node = editor.state.doc.nodeAt(pos);
  if (!node) return;
  editor.view.dispatch(editor.state.tr.delete(pos, pos + node.nodeSize).setMeta("addToHistory", false));
  const src = node.attrs.src as string;
  if (src?.startsWith("blob:")) URL.revokeObjectURL(src);
}
