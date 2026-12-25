// ============================================================================
// The app's one upload queue. It lives at module level and is mounted (UploadCenter) in the app layout, outside the
// Files and workspace routes, so moving around the app never stops an upload.
//
// - Two files at a time per storage (a Files storage account, or the workspace's), chunks of one file in order.
// - Each file runs through the resumable engine (engine.ts): retries with backoff, Retry-After, resume from the
//   server's offset, a new session after 410, and the single-request upload on an older service.
// - Pause / resume / cancel (cancel aborts the server session) and Retry after a failure.
// - Files and team uploads are also written to this device (record in IndexedDB, bytes in OPFS) so they can continue
//   after a reload; the app then asks: Continue / Discard / Decide later. Chat attachments are kept by the chat outbox
//   (with their bytes) instead, which sends them again with the same Idempotency-Key: the service answers the session
//   that is already open, so they continue where they stopped too.
// ============================================================================

import { idempotencySupported } from "../idempotent-upload";
import { filesServiceUrl } from "./config";
import { BUCKET_CORS_HELP, runUpload, UploadFailure, type EngineDeps, type EngineInput, type EnginePhase } from "./engine";
import { sha256Hex } from "./hash";
import { legacyUpload } from "./legacy";
import { planRestore, restoreSummary } from "./restore";
import { canStage, listStaged, newStagedId, openStaged, removeStaged, stageFile } from "./staging";
import { removeUploadStaging } from "./staging-dir";
import { clearRecords, deleteRecord, loadRecords, saveRecord } from "./store";
import { isAbortError, xhrTransport, type Transport } from "./transport";
import { announceThumbnail, makeThumbnail, uploadS3Thumbnail } from "./thumbnail-maker";
import { S3_THUMB, TELEGRAM_THUMB, thumbKind, thumbWorthIt } from "./thumbnail-plan";
import type { UploadFinisher, UploadRecord, UploadSource, UploadStatus, UploadTarget, UploadView } from "./types";

/** What the single-request upload takes (Files' former limit): the fallback when a bucket refuses direct uploads. */
const LEGACY_MAX_BYTES = 100 * 1024 * 1024;

/** Files at a time per storage. */
export const MAX_PARALLEL_PER_STORAGE = 2;

export interface EnqueueSpec {
  file: Blob;
  name?: string;
  mimeType?: string;
  target: UploadTarget;
  source: UploadSource;
  /** One key per logical upload, the same for every retry of it. */
  idempotencyKey: string;
  /** Keep it on this device (IndexedDB + OPFS) so it can continue after a reload. */
  persist: boolean;
  finisher?: UploadFinisher;
  onProgress?: (sent: number, total: number) => void;
  onNote?: (note: string | undefined) => void;
  /** The panel's Cancel, for an upload a page owns (the chat outbox discards the message, which cancels the upload). */
  onUserCancel?: () => void;
}

export interface UploadHandle {
  id: string;
  /** The service's item JSON (as the legacy upload answers it). Rejects with UploadFailure or UploadCancelled. */
  done: Promise<unknown>;
}

export class UploadCancelled extends Error {
  constructor() {
    super("Upload cancelled");
    this.name = "UploadCancelled";
  }
}

export interface CompletedUpload {
  id: string;
  target: UploadTarget;
  source: UploadSource;
  name: string;
  result: unknown;
  /** No page was waiting for it (it continued after a reload, or was retried from the panel). */
  unattended: boolean;
}

export type LeaveKind = "signout" | "clear";
export type LeaveChoice = "continue" | "discard" | "stay";

export interface UploadSnapshot {
  uploads: UploadView[];
  /** Uploads still going (queued, uploading, retrying, saving). */
  active: number;
  /** After a reload: unfinished uploads to ask about. */
  restore: { count: number; bytes: number; title: string } | null;
  /** An in-app action that would stop uploads, waiting for the user's choice. */
  leave: { kind: LeaveKind; active: number } | null;
}

interface Waiter {
  resolve: (value: unknown) => void;
  reject: (err: unknown) => void;
}

interface Job {
  record: UploadRecord;
  persist: boolean;
  file: Blob | null;
  status: UploadStatus;
  sent: number;
  samples: { t: number; b: number }[];
  speed: number;
  retryAt?: number;
  error?: string;
  errorHelp?: string;
  note?: string;
  controller?: AbortController;
  stop?: "pause" | "cancel";
  waiters: Waiter[];
  spec?: Pick<EnqueueSpec, "onProgress" | "onNote" | "onUserCancel">;
  restored: boolean;
  staging?: AbortController;
}

const ACTIVE: ReadonlySet<UploadStatus> = new Set(["queued", "uploading", "retrying", "saving"]);
const FINISHED: ReadonlySet<UploadStatus> = new Set(["done", "cancelled"]);
const SPEED_WINDOW_MS = 8_000;
const TAB_LOCK_PREFIX = "airsend-upload-tab:";

type FinisherLoader = () => Promise<{ finishUpload: (finisher: UploadFinisher, result: unknown) => Promise<void> }>;

const scopeOf = (t: UploadTarget) => (t.kind === "drive" ? `drive:${t.providerId}:${t.accountId}` : "workspace");

function waitOnline(signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || navigator.onLine) return resolve();
    const done = () => {
      window.removeEventListener("online", done);
      signal.removeEventListener("abort", aborted);
      resolve();
    };
    const aborted = () => {
      window.removeEventListener("online", done);
      reject(signal.reason ?? new DOMException("aborted", "AbortError"));
    };
    window.addEventListener("online", done);
    signal.addEventListener("abort", aborted, { once: true });
  });
}

export class UploadManager {
  private jobs = new Map<string, Job>();
  private listeners = new Set<() => void>();
  private completed = new Set<(e: CompletedUpload) => void>();
  private finishers = new Map<string, FinisherLoader>();
  private email = "";
  private readonly tabId = newStagedId();
  private restoreAsk = false;
  private leave: { kind: LeaveKind; resolve: (c: LeaveChoice) => void } | null = null;
  private snapshot: UploadSnapshot | null = null;
  private notifyTimer: ReturnType<typeof setTimeout> | null = null;
  private legacyServices = new Set<string>();
  private lockTaken = false;
  /** Thumbnails made after uploads, one at a time (decoding is heavy), never blocking the queue. */
  private thumbnails: Promise<void> = Promise.resolve();
  /** Set once the user chose to leave: the page's "leave site?" prompt is not shown. */
  unloadAllowed = false;

  constructor(
    private readonly transport: Transport = xhrTransport,
    /** Does the service take Idempotency-Key? (no: an older service, without /api/uploads either) */
    private readonly keySupport: (baseUrl: string) => Promise<boolean> = (u) => idempotencySupported(u),
  ) {}

  // ── state for the UI ──

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = (): UploadSnapshot => {
    if (this.snapshot) return this.snapshot;
    const uploads = [...this.jobs.values()].map((j) => this.view(j));
    const active = uploads.filter((u) => ACTIVE.has(u.status)).length;
    const restored = [...this.jobs.values()].filter((j) => j.restored && j.status === "paused");
    this.snapshot = {
      uploads,
      active,
      restore: this.restoreAsk && restored.length ? restoreSummary(restored.map((j) => j.record)) : null,
      leave: this.leave ? { kind: this.leave.kind, active } : null,
    };
    return this.snapshot;
  };

  /** Uploads that leaving the page would stop. */
  activeCount(): number {
    return [...this.jobs.values()].filter((j) => ACTIVE.has(j.status)).length;
  }

  onCompleted(fn: (e: CompletedUpload) => void): () => void {
    this.completed.add(fn);
    return () => this.completed.delete(fn);
  }

  /** Work done after a restored upload completes, loaded when needed (e.g. "workspace-team": list it in the team). */
  setFinisher(kind: UploadFinisher["kind"], loader: FinisherLoader): void {
    this.finishers.set(kind, loader);
  }

  private view(j: Job): UploadView {
    const r = j.record;
    const left = r.size - j.sent;
    return {
      id: r.id,
      name: r.name,
      size: r.size,
      mimeType: r.mimeType,
      source: r.source,
      target: r.target,
      status: j.status,
      sent: j.sent,
      speed: j.status === "uploading" ? j.speed : 0,
      eta: j.status === "uploading" && j.speed > 0 ? Math.ceil(left / j.speed) : undefined,
      retryAt: j.status === "retrying" ? j.retryAt : undefined,
      error: j.error,
      errorHelp: j.errorHelp,
      note: j.note,
      resumable: r.source === "chat" || (j.persist && !!r.staged),
      restored: j.restored || undefined,
      createdAt: r.createdAt,
    };
  }

  private changed(soon = false) {
    if (soon) {
      if (this.notifyTimer) return;
      this.notifyTimer = setTimeout(() => {
        this.notifyTimer = null;
        this.changed();
      }, 250);
      return;
    }
    if (this.notifyTimer) {
      clearTimeout(this.notifyTimer);
      this.notifyTimer = null;
    }
    this.snapshot = null;
    for (const fn of this.listeners) fn();
  }

  // ── the signed-in account, and uploads left from before a reload ──

  /** Called by the app once the account is known; offers that account's unfinished uploads from before. */
  async configure(email: string | null | undefined): Promise<void> {
    const next = (email ?? "").trim().toLowerCase();
    if (!next || next === this.email) return;
    this.email = next;
    await this.takeTabLock();
    const records = await loadRecords();
    const plan = planRestore(records, { email: next, liveTabs: await this.liveTabs(), now: Date.now() });
    for (const r of plan.abandon) void this.dropRecord(r, true);
    // Copies no upload refers to (a tab closed mid-copy): removed.
    const referenced = new Set(records.map((r) => r.stagedId).filter(Boolean));
    for (const id of await listStaged()) if (!referenced.has(id)) void removeStaged(id);
    for (const r of plan.offer) {
      if (this.jobs.has(r.id)) continue;
      this.jobs.set(r.id, {
        record: r,
        persist: true,
        file: null,
        status: "paused",
        sent: r.session?.received ?? 0,
        samples: [],
        speed: 0,
        waiters: [],
        restored: true,
        note: r.paused ? "Paused" : undefined,
      });
    }
    this.restoreAsk = plan.offer.length > 0;
    this.changed();
  }

  private async takeTabLock() {
    if (this.lockTaken || typeof navigator === "undefined" || !navigator.locks) return;
    this.lockTaken = true;
    // Held while this tab lives: another tab starting up leaves this tab's uploads alone.
    void navigator.locks.request(TAB_LOCK_PREFIX + this.tabId, () => new Promise<void>(() => undefined)).catch(() => undefined);
  }

  private async liveTabs(): Promise<Set<string>> {
    const live = new Set<string>([this.tabId]);
    try {
      const state = await navigator.locks?.query();
      for (const l of state?.held ?? []) if (l.name?.startsWith(TAB_LOCK_PREFIX)) live.add(l.name.slice(TAB_LOCK_PREFIX.length));
    } catch {
      // no Web Locks: every stored upload is treated as left over
    }
    return live;
  }

  /** Continue the uploads from before the reload (from the server's offset; a new session if it expired). */
  async continueRestored(ids?: string[]): Promise<void> {
    this.restoreAsk = false;
    const jobs = [...this.jobs.values()].filter((j) => j.restored && j.status === "paused" && (!ids || ids.includes(j.record.id)));
    this.changed();
    await Promise.all(jobs.map((j) => this.resume(j.record.id)));
  }

  /** Drop the uploads from before the reload: their sessions are aborted and the copies on this device removed. */
  async discardRestored(ids?: string[]): Promise<void> {
    this.restoreAsk = false;
    const jobs = [...this.jobs.values()].filter((j) => j.restored && j.status === "paused" && (!ids || ids.includes(j.record.id)));
    for (const j of jobs) this.jobs.delete(j.record.id);
    this.changed();
    await Promise.all(jobs.map((j) => this.dropRecord(j.record, true)));
  }

  /** "Decide later": they stay paused in the panel, and the question comes back on the next start. */
  deferRestored(): void {
    this.restoreAsk = false;
    this.changed();
  }

  // ── queueing ──

  enqueue(spec: EnqueueSpec): UploadHandle {
    // The same logical upload again (a retry by its page, the same file picked again): the same row.
    const same = [...this.jobs.values()].find((j) => j.record.idempotencyKey === spec.idempotencyKey && !FINISHED.has(j.status));
    if (same) {
      same.spec = spec;
      if (!same.file) same.file = spec.file;
      const done = new Promise<unknown>((resolve, reject) => same.waiters.push({ resolve, reject }));
      if (same.status === "failed" || (same.status === "paused" && same.restored)) {
        same.restored = false;
        same.error = undefined;
        same.status = "queued";
        this.changed();
        this.pump();
      }
      return { id: same.record.id, done };
    }

    const now = Date.now();
    const name = spec.name ?? (spec.file instanceof File ? spec.file.name : "file");
    const record: UploadRecord = {
      id: newStagedId(),
      accountEmail: this.email,
      name,
      size: spec.file.size,
      mimeType: spec.mimeType ?? (spec.file.type || "application/octet-stream"),
      lastModified: spec.file instanceof File ? spec.file.lastModified : undefined,
      target: spec.target,
      source: spec.source,
      idempotencyKey: spec.idempotencyKey,
      createdAt: now,
      updatedAt: now,
      ownerTab: this.tabId,
      finisher: spec.finisher,
    };
    const job: Job = {
      record,
      persist: spec.persist && !!this.email,
      file: spec.file,
      status: "queued",
      sent: 0,
      samples: [],
      speed: 0,
      waiters: [],
      spec,
      restored: false,
    };
    const done = new Promise<unknown>((resolve, reject) => job.waiters.push({ resolve, reject }));
    this.jobs.set(record.id, job);
    if (job.persist) {
      void saveRecord(record);
      void this.stage(job);
    }
    this.changed();
    this.pump();
    return { id: record.id, done };
  }

  /** Copy the bytes to OPFS (in parallel with the upload); the upload continues after a reload once it is done. */
  private async stage(job: Job) {
    const r = job.record;
    const stagedBytes = [...this.jobs.values()].reduce((n, j) => n + (j !== job && j.record.stagedId ? j.record.size : 0), 0);
    if (!job.file || !(await canStage(r.size, stagedBytes))) {
      job.note = "Won't continue after a refresh: not enough space on this device to keep a copy";
      this.changed();
      return;
    }
    r.stagedId = newStagedId();
    await saveRecord(r);
    const controller = new AbortController();
    job.staging = controller;
    const ok = await stageFile(r.stagedId, job.file, controller.signal);
    job.staging = undefined;
    if (!this.jobs.has(r.id) || FINISHED.has(job.status)) {
      await removeStaged(r.stagedId);
      return;
    }
    if (ok) {
      r.staged = true;
      await saveRecord(r);
    } else {
      r.stagedId = undefined;
      job.note = "Won't continue after a refresh: this browser couldn't keep a copy";
      await saveRecord(r);
    }
    this.changed();
  }

  private running(scope: string) {
    let n = 0;
    for (const j of this.jobs.values()) if (j.controller && scopeOf(j.record.target) === scope) n++;
    return n;
  }

  private pump() {
    for (const job of this.jobs.values()) {
      if (job.status !== "queued" || job.controller || !job.file) continue;
      if (this.running(scopeOf(job.record.target)) >= MAX_PARALLEL_PER_STORAGE) continue;
      void this.start(job);
    }
  }

  private async deps(): Promise<EngineDeps> {
    const baseUrl = filesServiceUrl();
    const useKey = await this.keySupport(baseUrl);
    // An older service (no Idempotency-Key in its CORS rules, or /api/uploads answered 404) gets one request. "No key"
    // is asked again each time (the probe also fails while the service is unreachable); a 404 holds for the session.
    const forceLegacy = !useKey || this.legacyServices.has(baseUrl);
    return {
      baseUrl,
      transport: this.transport,
      forceLegacy,
      legacy: (input, ctx) => {
        if (!forceLegacy) this.legacyServices.add(baseUrl);
        return legacyUpload(input, ctx, { baseUrl, transport: this.transport, useKey });
      },
      hash: sha256Hex,
      // Telegram (MTProto) sends a JPEG thumbnail with the document, when the session asks for one.
      thumbnail: (input, signal) => {
        const kind = thumbKind(input.mimeType, input.name);
        return thumbWorthIt(kind, input.size) ? makeThumbnail(input.file, kind, TELEGRAM_THUMB, signal) : Promise.resolve(null);
      },
      // A bucket without CORS rules for this site: files the older single request takes still get through.
      corsFallbackMaxBytes: LEGACY_MAX_BYTES,
      isOffline: () => typeof navigator !== "undefined" && navigator.onLine === false,
      waitOnline,
    };
  }

  private async start(job: Job) {
    const controller = new AbortController();
    job.controller = controller;
    job.stop = undefined;
    job.status = "uploading";
    job.error = undefined;
    job.errorHelp = undefined;
    job.samples = [];
    job.speed = 0;
    if (job.restored) {
      job.restored = false;
      job.record.ownerTab = this.tabId;
    }
    this.changed();
    const r = job.record;
    const input: EngineInput = {
      file: job.file as Blob,
      name: r.name,
      size: r.size,
      mimeType: r.mimeType,
      target: r.target,
      idempotencyKey: r.idempotencyKey,
      session: r.session,
    };
    try {
      const deps = await this.deps();
      const { result } = await runUpload(
        input,
        deps,
        {
          onSession: (s) => {
            r.session = s;
            r.updatedAt = Date.now();
            if (job.persist) void saveRecord(r);
          },
          onProgress: (bytes) => this.progress(job, bytes),
          onPhase: (p) => this.phase(job, p),
        },
        controller.signal,
      );
      job.controller = undefined;
      await this.finish(job, result);
    } catch (err) {
      job.controller = undefined;
      this.failed(job, err);
    } finally {
      this.pump();
    }
  }

  private progress(job: Job, bytes: number) {
    const t = Date.now();
    job.sent = bytes;
    job.samples.push({ t, b: bytes });
    while (job.samples.length > 2 && t - job.samples[0].t > SPEED_WINDOW_MS) job.samples.shift();
    const first = job.samples[0];
    const dt = (t - first.t) / 1000;
    job.speed = dt >= 0.5 && bytes >= first.b ? (bytes - first.b) / dt : job.speed;
    job.spec?.onProgress?.(bytes, job.record.size);
    this.changed(true);
  }

  private phase(job: Job, p: EnginePhase) {
    const note = (n: string | undefined) => {
      job.note = n;
      job.spec?.onNote?.(n);
    };
    if (p.phase === "uploading") {
      job.status = "uploading";
      job.retryAt = undefined;
      note(undefined);
    } else if (p.phase === "saving") {
      job.status = "saving";
      note("Saving to storage…");
    } else if (p.phase === "offline") {
      job.status = "retrying";
      job.retryAt = undefined;
      note("Waiting for connection…");
    } else {
      job.status = "retrying";
      job.retryAt = p.retryAt;
      job.samples = [];
      note(p.reason === "busy" ? "Still being saved…" : p.reason === "rate_limited" ? "The storage asked us to slow down" : "Connection dropped, retrying…");
    }
    this.changed();
  }

  /**
   * S3 keeps no thumbnails of its own: after an image or video lands in a Files folder, a small WebP of the local file
   * goes straight to the bucket (presigned PUT). Best effort, in the background, one at a time.
   */
  private thumbnailAfter(r: UploadRecord, file: Blob, result: unknown) {
    const target = r.target;
    if (target.kind !== "drive" || target.providerId !== "s3") return;
    const kind = thumbKind(r.mimeType, r.name);
    const fileId = (result as { file?: { id?: unknown } } | null)?.file?.id;
    if (!thumbWorthIt(kind, r.size) || typeof fileId !== "string" || !fileId) return;
    this.thumbnails = this.thumbnails
      .then(async () => {
        const blob = await makeThumbnail(file, kind, S3_THUMB);
        if (!blob) return;
        const outcome = await uploadS3Thumbnail({
          transport: this.transport,
          baseUrl: filesServiceUrl(),
          providerId: target.providerId,
          accountId: target.accountId,
          fileId,
          blob,
        });
        if (outcome === "ok") announceThumbnail(target.providerId, target.accountId, fileId);
      })
      .catch(() => undefined);
  }

  private async finish(job: Job, result: unknown) {
    const r = job.record;
    job.status = "done";
    job.sent = r.size;
    job.note = undefined;
    job.spec?.onNote?.(undefined);
    job.spec?.onProgress?.(r.size, r.size);
    const unattended = job.waiters.length === 0;
    for (const w of job.waiters.splice(0)) w.resolve(result);
    this.changed();
    void this.dropRecord(r, false);
    if (unattended && r.finisher) {
      const loader = this.finishers.get(r.finisher.kind);
      try {
        if (loader) await (await loader()).finishUpload(r.finisher, result);
      } catch {
        // the file is stored; listing it can be done from the app
      }
    }
    if (job.file) this.thumbnailAfter(r, job.file, result);
    const event: CompletedUpload = { id: r.id, target: r.target, source: r.source, name: r.name, result, unattended };
    for (const fn of this.completed) {
      try {
        fn(event);
      } catch {
        // a listener's problem
      }
    }
  }

  private failed(job: Job, err: unknown) {
    if (job.stop === "pause") {
      job.status = "paused";
      job.note = "Paused";
      job.record.paused = true;
      if (job.persist) void saveRecord(job.record);
      this.changed();
      return;
    }
    if (job.stop === "cancel" || isAbortError(err)) {
      this.cancelled(job);
      return;
    }
    job.status = "failed";
    job.note = undefined;
    if (err instanceof UploadFailure) {
      job.error = err.message;
      job.errorHelp = err.kind === "cors" ? BUCKET_CORS_HELP : undefined;
    } else {
      job.error = (err as Error)?.message || "Upload failed";
    }
    for (const w of job.waiters.splice(0)) w.reject(err);
    this.changed();
  }

  private cancelled(job: Job) {
    job.status = "cancelled";
    for (const w of job.waiters.splice(0)) w.reject(new UploadCancelled());
    this.jobs.delete(job.record.id);
    this.changed();
    void this.dropRecord(job.record, true);
  }

  /** Forget a record: its OPFS copy, and (abort) its server session. */
  private async dropRecord(r: UploadRecord, abort: boolean) {
    const job = this.jobs.get(r.id);
    job?.staging?.abort();
    if (abort && r.session?.uploadId) await this.abortSession(r);
    if (r.stagedId) await removeStaged(r.stagedId);
    await deleteRecord(r.id);
    r.session = undefined; // the Google session URL goes with it
  }

  private async abortSession(r: UploadRecord) {
    const id = r.session?.uploadId;
    if (!id) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5_000);
    try {
      await this.transport({
        method: "DELETE",
        url: `${filesServiceUrl()}/api/uploads/${encodeURIComponent(id)}`,
        credentials: true,
        signal: controller.signal,
      });
    } catch {
      // unreachable: the session expires on its own (24 h)
    } finally {
      clearTimeout(timer);
    }
  }

  // ── user actions ──

  pause(id: string): void {
    const job = this.jobs.get(id);
    if (!job || !ACTIVE.has(job.status)) return;
    if (job.controller) {
      job.stop = "pause";
      job.controller.abort();
    } else {
      job.status = "paused";
      job.note = "Paused";
      job.record.paused = true;
      if (job.persist) void saveRecord(job.record);
      this.changed();
    }
  }

  async resume(id: string): Promise<void> {
    const job = this.jobs.get(id);
    if (!job || job.status !== "paused") return;
    if (!job.file) {
      const r = job.record;
      job.file = r.stagedId ? await openStaged(r.stagedId, r.size, r.name, r.mimeType) : null;
      if (!job.file) {
        job.status = "failed";
        job.restored = false;
        job.error = "The copy of this file on this device is gone. Upload it again.";
        void this.dropRecord(r, true);
        this.changed();
        return;
      }
    }
    job.record.paused = false;
    job.record.ownerTab = this.tabId;
    if (job.persist) void saveRecord(job.record);
    job.restored = false;
    job.status = "queued";
    job.note = undefined;
    this.changed();
    this.pump();
  }

  /** Try a failed upload again (from where the server stands). */
  retry(id: string): void {
    const job = this.jobs.get(id);
    if (!job || job.status !== "failed" || !job.file) return;
    job.status = "queued";
    job.error = undefined;
    job.errorHelp = undefined;
    this.changed();
    this.pump();
  }

  /** The panel's Cancel. An upload a page owns is cancelled through that page (it cleans up its side too). */
  cancel(id: string): void {
    const job = this.jobs.get(id);
    if (!job) return;
    const ownerCancel = job.spec?.onUserCancel;
    if (ownerCancel && !FINISHED.has(job.status)) {
      job.spec = { ...job.spec, onUserCancel: undefined };
      ownerCancel();
      // The owner aborts its signal, which lands in cancelFromOwner; make sure it ends either way.
      if (this.jobs.get(id) === job) this.cancelFromOwner(id);
      return;
    }
    this.cancelFromOwner(id);
  }

  /** The page that started the upload cancelled it. */
  cancelFromOwner(id: string): void {
    const job = this.jobs.get(id);
    if (!job || FINISHED.has(job.status)) return;
    if (job.controller) {
      job.stop = "cancel";
      job.controller.abort();
    } else this.cancelled(job);
  }

  /** Remove a finished or failed row from the panel. */
  dismiss(id: string): void {
    const job = this.jobs.get(id);
    if (!job || ACTIVE.has(job.status)) return;
    if (job.status === "failed" || job.status === "paused") {
      this.cancelFromOwner(id);
      return;
    }
    this.jobs.delete(id);
    this.changed();
  }

  /** Remove every finished row. */
  clearFinished(): void {
    for (const [id, j] of this.jobs) if (j.status === "done") this.jobs.delete(id);
    this.changed();
  }

  /** Stop and drop every upload (sign out → Discard): sessions aborted, copies and records removed. */
  async discardAll(): Promise<void> {
    const jobs = [...this.jobs.values()];
    for (const job of jobs) {
      job.staging?.abort();
      if (job.controller) {
        job.stop = "cancel";
        job.controller.abort();
      }
      for (const w of job.waiters.splice(0)) w.reject(new UploadCancelled());
      this.jobs.delete(job.record.id);
    }
    this.restoreAsk = false;
    this.changed();
    await Promise.all(jobs.map((j) => this.dropRecord(j.record, true)));
  }

  /** "Clear data on this device": the queue and every staged copy go (the wipe deletes the database too). */
  async wipe(): Promise<void> {
    await this.discardAll();
    await Promise.all([clearRecords(), removeUploadStaging()]);
  }

  // ── leaving while uploads run ──

  /**
   * Ask before an in-app action that would stop the uploads (sign out, clear data). Resolves at once with "continue"
   * when nothing is running. "continue": go ahead, the uploads continue after the next sign-in (they are kept on this
   * device); "discard": they are stopped and removed first; "stay": don't do it.
   */
  confirmLeave(kind: LeaveKind): Promise<LeaveChoice> {
    if (this.activeCount() === 0) return Promise.resolve("continue");
    this.leave?.resolve("stay");
    return new Promise<LeaveChoice>((resolve) => {
      this.leave = { kind, resolve };
      this.changed();
    });
  }

  answerLeave(choice: LeaveChoice): void {
    const pending = this.leave;
    this.leave = null;
    if (choice !== "stay") this.unloadAllowed = true;
    this.changed();
    pending?.resolve(choice);
  }
}

export const uploadManager = new UploadManager();
