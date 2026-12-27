"use client";

import { useEffect, useState } from "react";
import { airsendDB } from "@/db";
import { isImageSignature, signatureHtml } from "@/lib/mail/editor/mail-content";
import type { ISignature } from "@/lib/types/get-user-settings-response";

export interface MailSignature {
  key: string;
  name: string;
  /** Signature HTML. */
  html: string;
  isDefault: boolean;
}

const htmlOf = (s: ISignature) => {
  const line = s.line ?? "";
  if (isImageSignature(line)) return signatureHtml(line);
  // Text signatures are stored as typed: keep their line breaks.
  if (s.type === "text" && !/<[a-z][\s\S]*>/i.test(line)) {
    const esc = line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return `<p>${esc.split(/\r?\n/).join("<br>")}</p>`;
  }
  return line;
};

/** Signatures of `accountEmail` from its stored settings; reloads when the account changes. */
export function useSignatures(accountEmail: string) {
  const [state, setState] = useState<{ account: string; list: MailSignature[]; loaded: boolean }>({ account: "", list: [], loaded: false });

  useEffect(() => {
    if (!accountEmail) return;
    let cancelled = false;
    airsendDB
      .getNestedItem("settings", accountEmail, "settings.signatures")
      .then(({ success, value }) => {
        if (cancelled) return;
        const raw = success && Array.isArray(value) ? (value as ISignature[]) : [];
        const list = raw
          .filter((s) => s && (s.line ?? "").trim())
          .map((s, i) => ({ key: s.key || `sig-${i}`, name: s.name || `Signature ${i + 1}`, html: htmlOf(s), isDefault: !!s.default }));
        setState({ account: accountEmail, list, loaded: true });
      })
      .catch((e) => {
        console.warn("fetchSignatures error:", e);
        if (!cancelled) setState({ account: accountEmail, list: [], loaded: true });
      });
    return () => {
      cancelled = true;
    };
  }, [accountEmail]);

  const current = state.account === accountEmail ? state : { account: accountEmail, list: [], loaded: false };
  const defaultSignature = current.list.find((s) => s.isDefault) ?? null;
  return { signatures: current.list, defaultSignature, loaded: current.loaded, account: current.account };
}
