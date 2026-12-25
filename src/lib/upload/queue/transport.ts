// ============================================================================
// One HTTP request for the upload engine. The browser one is XMLHttpRequest, which reports upload progress (fetch does
// not); tests pass a scripted one. Network failures are a NetworkError (with whether any byte went out), an abort is an
// AbortError, and every answer (any status) resolves.
// ============================================================================

export interface HttpRequest {
  method: "GET" | "HEAD" | "POST" | "PUT" | "DELETE";
  url: string;
  headers?: Record<string, string>;
  body?: Blob | FormData | string | null;
  /** Send cookies (our files service). Never for presigned S3 or Google URLs. */
  credentials?: boolean;
  /** Bytes of the body sent so far. */
  onUploadProgress?: (loaded: number) => void;
  signal?: AbortSignal;
}

export interface HttpResponse {
  status: number;
  /** A response header; null when absent or not exposed by CORS. */
  header: (name: string) => string | null;
  text: string;
}

export type Transport = (req: HttpRequest) => Promise<HttpResponse>;

/** Nothing came back: offline, DNS, a dropped connection, or a CORS refusal (the browser can't tell us which). */
export class NetworkError extends Error {
  /** Some of the body went out before it failed. */
  readonly sent: boolean;
  constructor(sent: boolean) {
    super(sent ? "The connection dropped" : "Can't reach the server");
    this.name = "NetworkError";
    this.sent = sent;
  }
}

export function abortError(signal?: AbortSignal): Error {
  const reason = signal?.reason;
  if (reason instanceof Error) return reason;
  const err = new Error("aborted");
  err.name = "AbortError";
  return err;
}

export function isAbortError(err: unknown): boolean {
  return (err as { name?: string } | null)?.name === "AbortError";
}

/** The browser transport (XMLHttpRequest). */
export const xhrTransport: Transport = (req) =>
  new Promise<HttpResponse>((resolve, reject) => {
    if (req.signal?.aborted) return reject(abortError(req.signal));
    const xhr = new XMLHttpRequest();
    xhr.open(req.method, req.url);
    xhr.withCredentials = !!req.credentials;
    for (const [k, v] of Object.entries(req.headers ?? {})) xhr.setRequestHeader(k, v);
    xhr.responseType = "text";
    let sent = false;
    xhr.upload.onprogress = (e) => {
      if (e.loaded > 0) sent = true;
      req.onUploadProgress?.(e.loaded);
    };
    xhr.upload.onload = () => {
      sent = true;
    };
    const onAbort = () => xhr.abort();
    const cleanup = () => req.signal?.removeEventListener("abort", onAbort);
    xhr.onerror = () => {
      cleanup();
      reject(new NetworkError(sent));
    };
    xhr.ontimeout = xhr.onerror;
    xhr.onabort = () => {
      cleanup();
      reject(abortError(req.signal));
    };
    xhr.onload = () => {
      cleanup();
      resolve({
        status: xhr.status,
        header: (name) => {
          try {
            return xhr.getResponseHeader(name);
          } catch {
            return null;
          }
        },
        text: req.method === "HEAD" ? "" : (xhr.responseText ?? ""),
      });
    };
    req.signal?.addEventListener("abort", onAbort, { once: true });
    xhr.send(req.body ?? null);
  });
