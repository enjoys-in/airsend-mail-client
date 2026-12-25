// Text for the upload panel. Pure (format.test.ts).

import type { UploadView } from "./types";

export function bytesText(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  const v = n / 1024 ** i;
  return `${i === 0 ? v : v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}

export function etaText(seconds: number | undefined): string | undefined {
  if (seconds === undefined || !Number.isFinite(seconds)) return undefined;
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} s left`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min left`;
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return m ? `${h} h ${m} min left` : `${h} h left`;
}

/** The line under a row's name: "12 MB of 1.2 GB · 4.5 MB/s · 3 min left", "Retrying in 8 s", "Paused"... */
export function statusLine(u: UploadView, now: number): string {
  const amount = `${bytesText(u.sent)} of ${bytesText(u.size)}`;
  switch (u.status) {
    case "queued":
      return "Waiting…";
    case "uploading": {
      const parts = [amount];
      if (u.speed > 0) parts.push(`${bytesText(u.speed)}/s`);
      const eta = etaText(u.eta);
      if (eta) parts.push(eta);
      return parts.join(" · ");
    }
    case "retrying": {
      if (!u.retryAt) return u.note ?? "Waiting for connection…";
      const s = Math.max(0, Math.ceil((u.retryAt - now) / 1000));
      return `${u.note ? `${u.note.replace(/[,.]? ?retrying…$/i, "")} · ` : ""}Retrying in ${s} s`;
    }
    case "saving":
      return u.note ?? "Saving…";
    case "paused":
      return u.restored ? `Didn't finish · ${amount}` : `Paused · ${amount}`;
    case "done":
      return `Uploaded · ${bytesText(u.size)}`;
    case "failed":
      return u.error ?? "Upload failed";
    case "cancelled":
      return "Cancelled";
  }
}

/** The panel's header. */
export function headerText(uploads: readonly UploadView[]): string {
  const active = uploads.filter((u) => u.status === "queued" || u.status === "uploading" || u.status === "retrying" || u.status === "saving").length;
  if (active) return active === 1 ? "1 upload in progress" : `${active} uploads in progress`;
  const failed = uploads.filter((u) => u.status === "failed").length;
  if (failed) return failed === 1 ? "1 upload failed" : `${failed} uploads failed`;
  const paused = uploads.filter((u) => u.status === "paused").length;
  if (paused) return paused === 1 ? "1 upload paused" : `${paused} uploads paused`;
  const done = uploads.filter((u) => u.status === "done").length;
  return done === 1 ? "1 upload complete" : `${done} uploads complete`;
}
