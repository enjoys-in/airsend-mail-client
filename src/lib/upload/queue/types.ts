// ============================================================================
// Resumable uploads: the shapes shared by the engine, the manager and the UI.
//
// What is persisted (IndexedDB `airsend-files-uploads`) is an UploadRecord: names, sizes, offsets, part ETags, the target
// (folder / conversation ids) and the Idempotency-Key. Never a token, a cookie or a presigned URL. The one URL kept is
// Google Drive's resumable `sessionUrl`, which a resume needs; it goes as soon as the upload is complete or discarded.
// ============================================================================

/** How the files service wants this file's bytes (POST /api/uploads answers it). `legacy`: an older service, one request. */
export type UploadMode = "proxy" | "s3-direct" | "s3-direct-single" | "gdrive-direct" | "legacy";

export type WorkspaceContextType = "channel" | "dm" | "team";

export type UploadTarget =
  /** A Files folder of one storage account. */
  | { kind: "drive"; providerId: string; accountId: string; parentId: string }
  /** A workspace chat attachment (messageId) or team file: the organization's default storage. */
  | { kind: "workspace"; contextType: WorkspaceContextType; contextId: string; messageId?: string };

export interface S3Part {
  partNumber: number;
  etag: string;
  size?: number;
}

/** The server session of one upload, as far as this device knows it. */
export interface UploadSession {
  uploadId: string;
  mode: Exclude<UploadMode, "legacy">;
  /** proxy / gdrive: the chunk size; s3: the part size. */
  chunkSize: number;
  /** s3-direct: number of parts. */
  partCount?: number;
  /** Bytes the server (or Google / S3) holds. */
  received: number;
  /** s3-direct: the parts stored so far (number + ETag). */
  parts?: S3Part[];
  /** gdrive-direct only: Google's resumable session (needed to resume; cleared once done or discarded). */
  sessionUrl?: string;
  /** s3-direct-single: the headers the presigned PUT was signed with (Content-Type). */
  putHeaders?: Record<string, string>;
  expiresAt?: string;
}

/** Who started the upload, which says what happens once it is done. */
export type UploadSource = "files" | "chat" | "team";

/** Work left after a restored upload (no page waiting for it any more) completes. */
export type UploadFinisher = { kind: "workspace-team"; teamId: string; channelId?: string; email: string };

/** One upload, as stored in IndexedDB. */
export interface UploadRecord {
  id: string;
  /** The signed-in account (lowercase): only its own uploads are offered after a reload. */
  accountEmail: string;
  name: string;
  size: number;
  mimeType: string;
  lastModified?: number;
  target: UploadTarget;
  source: UploadSource;
  idempotencyKey: string;
  createdAt: number;
  updatedAt: number;
  session?: UploadSession;
  /** The OPFS copy of the bytes (random id), when one is being or was written. */
  stagedId?: string;
  /** The OPFS copy is complete: the upload can continue after a reload. */
  staged?: boolean;
  /** The tab that runs it (a Web Lock is held under this id while that tab lives). */
  ownerTab?: string;
  /** Paused by the user: it stays paused after a reload too. */
  paused?: boolean;
  finisher?: UploadFinisher;
}

export type UploadStatus =
  | "queued"
  | "uploading"
  | "paused"
  | "retrying"
  /** Every byte is out; the service is finishing (assembling parts, storing the last Telegram piece). */
  | "saving"
  | "done"
  | "failed"
  | "cancelled";

/** What the panel shows for one upload. */
export interface UploadView {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  source: UploadSource;
  target: UploadTarget;
  status: UploadStatus;
  /** Bytes the service holds or that are on their way. */
  sent: number;
  /** Bytes per second (recent average); 0 when unknown. */
  speed: number;
  /** Seconds left; undefined when unknown. */
  eta?: number;
  /** status retrying: when the next try starts (epoch ms). */
  retryAt?: number;
  error?: string;
  /** A help link for the error (bucket CORS). */
  errorHelp?: string;
  note?: string;
  /** Survives a page refresh (its bytes are staged on this device). */
  resumable: boolean;
  /** Restored after a reload, waiting for the user to continue it. */
  restored?: boolean;
  createdAt: number;
}
