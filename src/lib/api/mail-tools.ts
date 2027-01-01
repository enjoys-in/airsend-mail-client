// ============================================================================
// The mail tools of the active mailbox (apiv2, X-Mailbox-Email aware through
// api.instance): follow-ups, templates and mail merges. Each answers
// { message, result, success }; a refusal is usually HTTP 200 with
// success:false and a message to show (403 when a shared mailbox role is
// missing). null from a list: the API has no such route (404).
// ============================================================================

import { isAxiosError, type AxiosRequestConfig } from "axios";

import { instance } from "./api.instance";

/** A request the server refused, with its message and its `result` (e.g. the merge's missing fields). */
export class MailToolError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details: unknown = null
  ) {
    super(message);
  }
}

type Method = "get" | "post" | "patch" | "delete";

/** Calls /api/v1`path` and answers its `result`; throws MailToolError with the server's message. */
export async function toolCall<T>(method: Method, path: string, body?: unknown, fallback = "Something went wrong"): Promise<T> {
  const config: AxiosRequestConfig = { cachePolicy: "no-store" };
  try {
    const url = `/api/v1${path}`;
    const { data } =
      method === "get" || method === "delete"
        ? await instance[method](url, config)
        : await instance[method](url, body ?? {}, config);
    if (!data?.success) throw new MailToolError(data?.message || fallback, 200, data?.result ?? null);
    return data.result as T;
  } catch (e) {
    if (e instanceof MailToolError) throw e;
    if (isAxiosError(e)) {
      const status = e.response?.status ?? 0;
      const res = e.response?.data as { message?: string; result?: unknown } | undefined;
      if (status === 403) throw new MailToolError(res?.message || "You don't have permission to do this in this mailbox.", 403, res?.result ?? null);
      throw new MailToolError(res?.message || fallback, status, res?.result ?? null);
    }
    throw new MailToolError(e instanceof Error ? e.message : fallback, 0);
  }
}

/** A list read: null when the API has no such route (404), so the view can hide itself. */
export async function toolList<T>(path: string, fallback: string): Promise<T[] | null> {
  try {
    const result = await toolCall<T[]>("get", path, undefined, fallback);
    return Array.isArray(result) ? result : [];
  } catch (e) {
    if (e instanceof MailToolError && e.status === 404) return null;
    throw e;
  }
}
