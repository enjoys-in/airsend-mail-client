"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeftRight,
  Bot,
  CalendarDays,
  CheckCircle2,
  Globe,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { AirsendLogo } from "@/components/shared/airsend-logo";
import {
  McpApi,
  type McpConsentRequest,
  errorMessage,
  isUnauthorized,
  signInUrl,
} from "@/lib/api/mcp";

/**
 * OAuth consent for MCP clients (Claude, ChatGPT, ...): airsend-api's /oauth/authorize sends the
 * browser here with ?request_id=. Signed out → login, then back here. Allow/Deny → airsend-api
 * answers with the client's redirect URL (with a code, or access_denied).
 */
export default function Page() {
  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-[#fafafa] px-4 py-12 text-[#0f0f10] dark:bg-[#09090d] dark:text-[#f5f4f6] sm:px-6 md:py-16">
      <OAuthBackdrop />
      <div className="relative z-10 w-full max-w-[540px]">
        <Suspense fallback={<Spinner />}>
          <Consent />
        </Suspense>
      </div>
    </div>
  );
}

function OAuthBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      <div
        className="absolute inset-0 opacity-60 dark:opacity-50"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(120,120,140,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(120,120,140,0.08) 1px, transparent 1px)",
          backgroundSize: "52px 52px",
          WebkitMaskImage:
            "radial-gradient(ellipse 78% 72% at 50% 45%, #000 30%, transparent 100%)",
          maskImage:
            "radial-gradient(ellipse 78% 72% at 50% 45%, #000 30%, transparent 100%)",
        }}
      />
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id="oa-violet" cx="18%" cy="18%" r="48%">
            <stop offset="0%" stopColor="#6d55c7" stopOpacity="0.3" />
            <stop offset="55%" stopColor="#8b5cf6" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#6d55c7" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="oa-coral" cx="84%" cy="16%" r="44%">
            <stop offset="0%" stopColor="#f0645e" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#f0645e" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="oa-sky" cx="76%" cy="84%" r="50%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="oa-wave" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.18" />
            <stop offset="55%" stopColor="#a855f7" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#ec4899" stopOpacity="0.1" />
          </linearGradient>
        </defs>
        <g className="opacity-65 dark:opacity-100">
          <rect width="1440" height="900" fill="url(#oa-violet)" />
          <rect width="1440" height="900" fill="url(#oa-coral)" />
          <rect width="1440" height="900" fill="url(#oa-sky)" />
        </g>
        <path
          d="M-120 640 C 200 490, 440 800, 760 590 C 1050 400, 1220 580, 1560 390 L 1560 960 L -120 960 Z"
          fill="url(#oa-wave)"
          className="opacity-45 dark:opacity-55"
        />
        <g
          fill="none"
          stroke="currentColor"
          className="text-black/[0.045] dark:text-white/[0.05]"
        >
          <circle cx="720" cy="450" r="280" strokeWidth="1" />
          <circle cx="720" cy="450" r="390" strokeWidth="1" strokeDasharray="4 8" />
        </g>
      </svg>
    </div>
  );
}

const ACCESS: Record<string, { title: string; items: string[] }> = {
  mail: { title: "Airsend Mail", items: [] },
  api: {
    title: "AirSend account",
    items: ["Stay signed in on this device until you remove its access"],
  },
  calendar: {
    title: "Airsend Calendar",
    items: [
      "See your calendars, events and their attendees",
      "Create, change and delete events (attendees are emailed)",
      "Check when people who share their availability with you are busy",
    ],
  },
};

function Consent() {
  const searchParams = useSearchParams();
  const requestId = searchParams.get("request_id") ?? "";
  const [request, setRequest] = useState<McpConsentRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"allow" | "deny" | null>(null);
  const [allowed, setAllowed] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (searchParams.has("token")) {
      const url = new URL(window.location.href);
      url.searchParams.delete("token");
      window.history.replaceState(null, "", url.toString());
    }
    if (!requestId) {
      setError("This link is incomplete. Start connecting again from the app.");
      return;
    }
    McpApi.getConsentRequest(requestId)
      .then((res) => {
        setRequest(res.data.result);
        setAllowed(
          new Set(
            (res.data.result.permissions ?? [])
              .filter((p) => p.default)
              .map((p) => p.id)
          )
        );
      })
      .catch((err) => {
        if (isUnauthorized(err)) {
          window.location.href = signInUrl(
            `/v2/oauth/authorize?request_id=${encodeURIComponent(requestId)}`
          );
          return;
        }
        setError(
          errorMessage(
            err,
            "This request has expired. Start connecting again from the app."
          )
        );
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId]);

  const decide = async (approved: boolean) => {
    setBusy(approved ? "allow" : "deny");
    try {
      const choices = request?.permissions?.length ? [...allowed] : undefined;
      const res = await McpApi.decideConsentRequest(requestId, approved, choices);
      window.location.assign(res.data.result.redirect);
    } catch (err) {
      setBusy(null);
      setError(
        errorMessage(
          err,
          "Could not complete the request. Start connecting again from the app."
        )
      );
    }
  };

  if (error) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 py-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#e84c45]/25 bg-[#e84c45]/10 text-[#c93730] dark:border-[#f0645e]/30 dark:text-[#f07d77]">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold tracking-[-0.025em] text-[#0f0f10] dark:text-white">
              Cannot connect
            </h1>
            <p className="max-w-sm text-sm leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
              {error}
            </p>
          </div>
        </div>
      </Shell>
    );
  }

  if (!request) return <Spinner />;

  const access = ACCESS[request.scope] ?? {
    title: request.resource,
    items: ["Use this Airsend service on your behalf"],
  };
  const permissions = request.permissions ?? [];
  const ScopeIcon =
    request.scope === "mail"
      ? Mail
      : request.scope === "api"
        ? KeyRound
        : CalendarDays;

  const togglePermission = (id: string, on: boolean) =>
    setAllowed((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  return (
    <Shell>
      {/* Bridge Header */}
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-black/[0.08] bg-[#fafafa] text-[#3d3a40] dark:border-white/[0.1] dark:bg-[#1a1a22] dark:text-[#d8d6dd]">
            <Bot className="h-5 w-5" strokeWidth={1.65} />
          </div>
          <ArrowLeftRight className="h-4 w-4 text-[#827e85]" strokeWidth={1.65} />
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-black/[0.1] bg-[#0f0f10] text-white dark:border-white/[0.15] dark:bg-[#f5f4f6] dark:text-[#0a0a0c]">
            <ScopeIcon className="h-5 w-5" strokeWidth={1.7} />
          </div>
        </div>

        <h1 className="max-w-md text-2xl font-semibold leading-[1.2] tracking-[-0.03em] text-[#0f0f10] dark:text-white">
          Allow{" "}
          <span className="break-all underline decoration-black/20 underline-offset-4 dark:decoration-white/25">
            {request.client_name}
          </span>{" "}
          to use your {access.title}?
        </h1>

        <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-black/[0.08] bg-[#f4f1f2] px-3.5 py-1.5 text-xs text-[#5f5d60] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#a2a0a6]">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
          <span className="shrink-0">Signed in as</span>
          <span className="truncate font-medium text-[#0f0f10] dark:text-white">
            {request.email}
          </span>
        </div>
      </div>

      {/* Permissions Section */}
      <div className="rounded-2xl border border-black/[0.08] bg-[#fafafa] p-5 sm:p-6 dark:border-white/[0.09] dark:bg-[#15151d]">
        <div className="mb-4 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5f5d60] dark:text-[#a2a0a6]">
          <ScopeIcon className="h-3.5 w-3.5" />
          <span>It will be able to</span>
        </div>

        <div className="space-y-4">
          {permissions.length > 0 && (
            <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
              {permissions.map((p) => (
                <li
                  key={p.id}
                  className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <Checkbox
                    id={`perm-${p.id}`}
                    className="mt-0.5"
                    checked={allowed.has(p.id)}
                    onCheckedChange={(v) => togglePermission(p.id, v === true)}
                  />
                  <label
                    htmlFor={`perm-${p.id}`}
                    className="flex-1 cursor-pointer space-y-0.5 leading-snug"
                  >
                    <span className="block text-sm font-medium text-[#0f0f10] dark:text-white">
                      {p.label}
                    </span>
                    {p.description && (
                      <span className="block text-xs font-normal leading-relaxed text-[#5f5d60] dark:text-[#9c9aa2]">
                        {p.description}
                      </span>
                    )}
                  </label>
                </li>
              ))}
            </ul>
          )}

          {access.items.length > 0 && (
            <ul className="space-y-3">
              {access.items.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm font-normal leading-relaxed text-[#2c2a2f] dark:text-[#d8d6dd]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* App & Redirect Verification */}
      <dl className="divide-y divide-black/[0.06] overflow-hidden rounded-2xl border border-black/[0.08] bg-white text-sm dark:divide-white/[0.07] dark:border-white/[0.09] dark:bg-[#101016]">
        <div className="flex items-center justify-between gap-4 px-5 py-3.5">
          <dt className="text-xs font-medium text-[#827e85]">App</dt>
          <dd className="flex min-w-0 items-center gap-2">
            <span className="truncate font-medium text-[#0f0f10] dark:text-white">
              {request.client_name}
            </span>
            {request.first_party ? (
              <span
                title="An app made by Airsend"
                className="shrink-0 rounded-full border border-emerald-600/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-400/25 dark:text-emerald-300"
              >
                Airsend app
              </span>
            ) : (
              <span
                title="The app chose this name itself"
                className="shrink-0 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:border-amber-400/25 dark:text-amber-300"
              >
                self-reported
              </span>
            )}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-3.5">
          <dt className="text-xs font-medium text-[#827e85]">Returns to</dt>
          <dd
            title={request.redirect_uri}
            className="flex min-w-0 items-center gap-1.5 font-mono text-xs text-[#2c2a2f] dark:text-[#d8d6dd]"
          >
            <Globe className="h-3.5 w-3.5 shrink-0 text-[#827e85]" />
            <span className="truncate">{request.redirect_host}</span>
          </dd>
        </div>
      </dl>

      {/* Revocation & Trust Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-black/[0.06] bg-[#f4f1f2]/60 px-4 py-3 text-xs leading-relaxed text-[#5f5d60] dark:border-white/[0.07] dark:bg-white/[0.025] dark:text-[#a2a0a6]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>
          Only allow apps you started connecting yourself. You can remove access any
          time in{" "}
          <span className="font-medium text-[#0f0f10] dark:text-white">
            Settings → AI connectors
          </span>
          .
        </span>
      </div>

      {/* Decision Actions */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => decide(false)}
          className="inline-flex h-11 items-center justify-center rounded-full border border-black/[0.12] bg-white text-sm font-medium text-[#0f0f10] transition-colors hover:border-black/25 hover:bg-[#f4f1f2] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.14] dark:bg-[#171720] dark:text-[#f5f4f6] dark:hover:border-white/25 dark:hover:bg-[#1f1f2b]"
        >
          {busy === "deny" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Deny
        </button>

        <button
          type="button"
          disabled={busy !== null || (permissions.length > 0 && allowed.size === 0)}
          onClick={() => decide(true)}
          className="inline-flex h-11 items-center justify-center rounded-full bg-[#0f0f10] text-sm font-medium text-white transition-colors hover:bg-[#26262a] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white"
        >
          {busy === "allow" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Allow
        </button>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-7 rounded-3xl border border-black/[0.08] bg-white/90 p-7 shadow-[0_2px_8px_rgba(15,15,16,0.04),0_26px_68px_-24px_rgba(15,15,16,0.16)] backdrop-blur-xl sm:p-10 dark:border-white/[0.1] dark:bg-[#111116]/90 dark:shadow-[0_0_0_1px_rgba(255,255,255,0.03)_inset,0_28px_74px_-24px_rgba(0,0,0,0.85)]">
      <div className="flex items-center justify-between border-b border-black/[0.06] pb-5 dark:border-white/[0.07]">
        <AirsendLogo size="md" />
        <span className="rounded-full border border-black/[0.08] bg-[#f4f1f2] px-2.5 py-0.5 text-[11px] font-medium text-[#5f5d60] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#a2a0a6]">
          Authorization
        </span>
      </div>
      {children}
    </div>
  );
}

function Spinner() {
  return (
    <Shell>
      <div className="flex flex-col items-center justify-center gap-3 py-14">
        <Loader2 className="h-6 w-6 animate-spin text-[#0f0f10] dark:text-white" />
        <p className="text-xs font-normal text-[#827e85]">
          Loading authorization request...
        </p>
      </div>
    </Shell>
  );
}
