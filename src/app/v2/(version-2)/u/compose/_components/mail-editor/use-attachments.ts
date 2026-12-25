"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ofss } from "@/db/ofs";
import { API } from "@/lib/api/handler";
import { __config } from "@/constants/config";
import { getActiveMailbox } from "@/lib/api/mailbox-context";

export interface AttachmentWithProgress {
  file: File;
  progress: number; // 0-100
  uploaded: boolean;
  /**
   * While uploading: a local placeholder (`upload-…`) used only to track progress / cancel.
   * Once uploaded: the server's file_id (a UUID). Delete and send use this id, so it must be the server's.
   */
  id: string;
  /** Filename as stored by the server (may differ from `file.name`). */
  serverName?: string;
  abort?: AbortController;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isServerAttachmentId = (id: string) => UUID_RE.test(id);


/**
 * Address an uploaded file is served from inside the app (inline images point here while editing).
 * It is authorised by the session cookie; an <img> cannot send X-Mailbox-Email, so a shared
 * mailbox's upload names the mailbox in the query.
 */
export const attachmentPreviewUrl = (fileId: string) => {
  const mailbox = getActiveMailbox();
  return `${__config.APP.BASE_URL}/api/v1/attachment/preview/${fileId}${mailbox ? `?mailbox=${encodeURIComponent(mailbox)}` : ""}`;
};

/**
 * An upload the server already holds (a cancelled scheduled mail's attachment, kept on its draft), listed as an
 * uploaded attachment. Its bytes stay on the server: the File is an empty stand-in carrying the name, type and size.
 */
export function storedAttachment(a: { file_id: string; filename: string; contentType: string; size: number }): AttachmentWithProgress {
  const file = new File([], a.filename, { type: a.contentType });
  Object.defineProperty(file, "size", { value: Math.max(0, Number(a.size) || 0) });
  return { file, progress: 100, uploaded: true, id: a.file_id, serverName: a.filename };
}

/** Pull `{ id, filename }` out of the upload response (`file_id`; older servers sent `id`), whichever envelope it is in. */
function parseUploadResponse(text: string, fileName: string): { id: string; filename: string } | null {
  let body: any;
  try {
    body = JSON.parse(text);
  } catch {
    return null;
  }
  const candidates: any[] = [];
  const visit = (v: any, depth = 0) => {
    if (!v || depth > 3) return;
    if (Array.isArray(v)) return v.forEach((x) => visit(x, depth + 1));
    if (typeof v !== "object") return;
    candidates.push(v);
    ["result", "data", "attachments", "files", "file"].forEach((k) => visit(v[k], depth + 1));
  };
  visit(body);
  const nameOf = (o: any): string | undefined => o.filename ?? o.fileName ?? o.file_name ?? o.originalname ?? o.name;
  const idOf = (o: any): string | undefined => [o.file_id, o.fileId, o.id].find((v) => typeof v === "string" && isServerAttachmentId(v));
  const withId = candidates.filter((o) => idOf(o));
  const hit = withId.find((o) => nameOf(o) === fileName) ?? withId[0];
  return hit ? { id: idOf(hit)!, filename: nameOf(hit) || fileName } : null;
}

export interface UploadHooks {
  /** Called with the placeholder id as soon as the upload starts. */
  onStart?: (file: File, localId: string) => void;
  onUploaded?: (file: File, localId: string, serverId: string, serverPath: string) => void;
  onFailed?: (file: File, localId: string) => void;
  /** Keep the file in the per-tab store so the attachment survives a reload. */
  persist?: boolean;
  /**
   * List the upload as an attachment (default). Inline images are not: the image in the text is
   * the file, and it is sent as an inline part, never also as an attachment.
   */
  track?: boolean;
}

export interface UseAttachmentsOptions {
  attachments?: AttachmentWithProgress[];
  setAttachments?: React.Dispatch<React.SetStateAction<AttachmentWithProgress[]>>;
  accountEmail: string;
  tabId: string;
  onUploadFiles?: (files: File[]) => Promise<void> | void;
  onDeleteFile?: (attachmentId: string, fileName: string) => Promise<boolean> | boolean;
}

/** Attachment list of a composer: uploads (with progress and cancel), removal, restore after reload. */
export function useAttachments({
  attachments: external,
  setAttachments: setExternal,
  accountEmail,
  tabId,
  onUploadFiles,
  onDeleteFile,
}: UseAttachmentsOptions) {
  const [internal, setInternal] = useState<AttachmentWithProgress[]>([]);
  const attachments = external ?? internal;
  const setAttachments = setExternal ?? setInternal;
  const attachmentsRef = useRef(attachments);
  useEffect(() => {
    attachmentsRef.current = attachments;
  }, [attachments]);

  const uploadFiles = useCallback(
    (files: File[], hooks: UploadHooks = {}) => {
      for (const file of files) {
        // Placeholder only: replaced by the server's UUID as soon as the upload succeeds.
        const localId = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const abort = new AbortController();
        const track = hooks.track !== false;
        const update: typeof setAttachments = (fn) => {
          if (track) setAttachments(fn);
        };
        update((prev) => [...prev, { file, progress: 0, uploaded: false, id: localId, abort }]);
        hooks.onStart?.(file, localId);

        const fd = new FormData();
        fd.append("attachments", file, file.name);
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `${__config.APP.BASE_URL}/api/v1/attachment/upload`);
        xhr.withCredentials = true;

        const fail = (why: string) => {
          console.error(why, file.name);
          update((prev) => prev.filter((u) => u.id !== localId));
          hooks.onFailed?.(file, localId);
        };

        xhr.upload.onprogress = (e) => {
          if (!e.lengthComputable) return;
          const percent = (e.loaded / e.total) * 100;
          update((prev) => prev.map((u) => (u.id === localId ? { ...u, progress: percent } : u)));
        };
        xhr.onload = () => {
          if (xhr.status < 200 || xhr.status >= 300) return fail(`Upload failed with status ${xhr.status}:`);
          const uploaded = parseUploadResponse(xhr.responseText, file.name);
          if (!uploaded) {
            // Without the server's UUID the file can be neither sent nor deleted.
            toast.error(`Could not attach ${file.name}`);
            return fail("Upload response had no attachment id:");
          }
          update((prev) =>
            prev.map((u) =>
              u.id === localId ? { ...u, id: uploaded.id, serverName: uploaded.filename, progress: 100, uploaded: true, abort: undefined } : u
            )
          );
          if (hooks.persist && accountEmail) {
            ofss
              .storeFiles(accountEmail, { tabId, files: [file], server: { id: uploaded.id, name: uploaded.filename } })
              .catch((e) => console.warn("ofss store error:", e));
          }
          hooks.onUploaded?.(file, localId, uploaded.id, `${uploaded.id}/${uploaded.filename}`);
        };
        xhr.onerror = () => fail("Upload network error:");
        xhr.onabort = () => hooks.onFailed?.(file, localId);
        abort.signal.addEventListener("abort", () => xhr.abort());
        xhr.send(fd);
      }
    },
    [accountEmail, setAttachments, tabId]
  );

  /** Files picked or dropped as attachments (not inline). */
  const addFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      if (onUploadFiles) await onUploadFiles(files);
      else uploadFiles(files, { persist: true });
    },
    [onUploadFiles, uploadFiles]
  );

  const handleFileUpload = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files || []);
      event.target.value = "";
      await addFiles(files);
    },
    [addFiles]
  );

  const cancelUpload = useCallback(
    (id: string) => {
      setAttachments((prev) => {
        prev.find((u) => u.id === id)?.abort?.abort();
        return prev.filter((u) => u.id !== id);
      });
    },
    [setAttachments]
  );

  const removeAttachment = useCallback(
    async (attachmentId: string) => {
      try {
        const fileObj = attachmentsRef.current.find((att) => att.id === attachmentId);
        if (!fileObj) return;
        const fileName = fileObj.serverName || fileObj.file.name;
        if (onDeleteFile) {
          if (await onDeleteFile(attachmentId, fileName)) setAttachments((prev) => prev.filter((att) => att.id !== attachmentId));
          return;
        }
        const { data } = await API.uploadDelete({ id: attachmentId, index: fileName });
        if (data?.success) {
          if (accountEmail) ofss.deleteFile(accountEmail, tabId, fileObj.file.name);
          setAttachments((prev) => prev.filter((att) => att.id !== attachmentId));
        }
      } catch (error) {
        console.error("removeAttachment error:", error);
      }
    },
    [accountEmail, onDeleteFile, setAttachments, tabId]
  );

  // Attachments uploaded before a reload of this tab.
  useEffect(() => {
    if (!accountEmail) return;
    let cancelled = false;
    ofss
      .getStoredFiles(accountEmail, tabId)
      .then((stored) => {
        if (cancelled) return;
        // Entries saved without a server id predate the fix and could never be sent or deleted.
        const valid = stored.filter((f) => f.serverId && isServerAttachmentId(f.serverId));
        if (valid.length === 0) return;
        setAttachments((prev) => {
          const have = new Set(prev.map((a) => a.id));
          const restored = valid
            .filter((f) => !have.has(f.serverId!))
            .map((f) => ({ file: f.file, progress: 100, uploaded: true, id: f.serverId!, serverName: f.serverName }));
          return restored.length ? [...prev, ...restored] : prev;
        });
      })
      .catch((e) => console.warn("fetchUploadedFiles error:", e));
    return () => {
      cancelled = true;
    };
  }, [accountEmail, tabId, setAttachments]);

  return { attachments, setAttachments, uploadFiles, addFiles, handleFileUpload, cancelUpload, removeAttachment };
}
