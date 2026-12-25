// ============================================================================
// The single-request upload of a files service without /api/uploads (it answers 404 there): POST /api/files/upload for
// a Files folder, POST /api/workspace/files for a workspace file, exactly as the app did before. The same Idempotency-Key
// as the resumable try is sent (when the service accepts the header), so a lost answer is retried without storing the
// file twice (lib/upload/idempotent-upload.ts).
// ============================================================================

import { IDEMPOTENCY_HEADER, parseRetryAfter, runIdempotentUpload, type UploadFailureKind } from "../idempotent-upload";
import { UploadFailure, type EngineInput, type LegacyContext } from "./engine";
import { NetworkError, type Transport } from "./transport";

class LegacyError extends Error {
  constructor(
    readonly kind: UploadFailureKind,
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly retryAfterMs?: number,
    readonly sent?: boolean,
  ) {
    super(message);
    this.name = "LegacyError";
  }
}

const GATEWAY = new Set([502, 503, 504]);

export interface LegacyDeps {
  baseUrl: string;
  transport: Transport;
  /** The service accepts the Idempotency-Key header. */
  useKey: boolean;
}

export async function legacyUpload(input: EngineInput, ctx: LegacyContext, deps: LegacyDeps): Promise<unknown> {
  const t = input.target;
  const file = input.file instanceof File ? input.file : new File([input.file], input.name, { type: input.mimeType });
  let url: string;
  const headers: Record<string, string> = {};
  const form = new FormData();
  if (t.kind === "drive") {
    url = `${deps.baseUrl}/api/files/upload?${new URLSearchParams({ parentId: t.parentId })}`;
    headers["X-Provider-Id"] = t.providerId;
    headers["X-Account-Id"] = t.accountId;
    form.append("file", file, input.name);
  } else {
    // The service streams the body and must know the context before the file part: query string, and fields first.
    const params = new URLSearchParams({ contextType: t.contextType, contextId: t.contextId });
    if (t.messageId) params.set("messageId", t.messageId);
    url = `${deps.baseUrl}/api/workspace/files?${params}`;
    form.append("contextType", t.contextType);
    form.append("contextId", t.contextId);
    if (t.messageId) form.append("messageId", t.messageId);
    form.append("file", file, input.name);
  }

  const attempt = async (key: string | null) => {
    ctx.onPhase({ phase: "uploading" });
    let res;
    try {
      res = await deps.transport({
        method: "POST",
        url,
        headers: key ? { ...headers, [IDEMPOTENCY_HEADER]: key } : headers,
        body: form,
        credentials: true,
        signal: ctx.signal,
        onUploadProgress: (loaded) => {
          ctx.onProgress(Math.min(input.size, loaded));
          if (loaded >= input.size) ctx.onPhase({ phase: "saving" });
        },
      });
    } catch (err) {
      if (err instanceof NetworkError) {
        throw new LegacyError(err.sent ? "lost" : "unreachable", err.message, 0, err.sent ? "response_lost" : "unreachable", undefined, err.sent);
      }
      throw err;
    }
    let body: any = null;
    try {
      body = res.text ? JSON.parse(res.text) : null;
    } catch {
      body = null;
    }
    if (res.status >= 200 && res.status < 300) return body;
    const message = body?.message ?? body?.error ?? (res.text || `HTTP ${res.status}`).slice(0, 200);
    const retryAfterMs = parseRetryAfter(res.header("Retry-After"));
    if (res.status === 409 && (body?.code === "upload_in_progress" || /still uploading/i.test(message))) {
      throw new LegacyError("in_progress", message, 409, "upload_in_progress", retryAfterMs, true);
    }
    if (GATEWAY.has(res.status)) throw new LegacyError("lost", "The files service did not answer in time", res.status, "response_lost", undefined, true);
    throw new LegacyError("fatal", message, res.status, body?.code);
  };

  try {
    return await runIdempotentUpload({
      key: input.idempotencyKey,
      useKey: deps.useKey,
      // A chat attachment: the service refuses a second file for the same message.
      safeWithoutKey: t.kind === "workspace" && !!t.messageId,
      attempt,
      classify: (err) => (err instanceof LegacyError ? err.kind : "fatal"),
      retryAfterMs: (err) => (err instanceof LegacyError ? err.retryAfterMs : undefined),
      onState: () => ctx.onPhase({ phase: "saving" }),
      signal: ctx.signal,
    });
  } catch (err) {
    if (err instanceof LegacyError) {
      const kind = err.kind === "fatal" ? "fatal" : "gave_up";
      throw new UploadFailure(kind, err.message, { status: err.status, code: err.code, sent: err.sent });
    }
    throw err;
  }
}
