"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Globe,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { AirsendLogo, AirsendMark } from "@/components/shared/airsend-logo";
import {
  McpApi,
  type McpConsentRequest,
  type McpPermission,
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
    <div className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-[#fafafa] px-4 py-8 text-[#0f0f10] dark:bg-[#09090d] dark:text-[#f5f4f6] sm:px-6 md:py-12">
      <OAuthBackdrop />
      <div className="relative z-10 flex w-full justify-center">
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
        className="absolute inset-0 opacity-65 dark:opacity-45"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(120,120,140,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(120,120,140,0.09) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 76% at 50% 45%, #000 30%, transparent 100%)",
          maskImage:
            "radial-gradient(ellipse 80% 76% at 50% 45%, #000 30%, transparent 100%)",
        }}
      />
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id="oa-violet" cx="16%" cy="20%" r="48%">
            <stop offset="0%" stopColor="#6d55c7" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#8b5cf6" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#6d55c7" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="oa-coral" cx="84%" cy="16%" r="42%">
            <stop offset="0%" stopColor="#f0645e" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#f0645e" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="oa-sky" cx="76%" cy="84%" r="48%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="oa-wave" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.16" />
            <stop offset="55%" stopColor="#a855f7" stopOpacity="0.11" />
            <stop offset="100%" stopColor="#ec4899" stopOpacity="0.08" />
          </linearGradient>
        </defs>
        <g className="opacity-70 dark:opacity-95">
          <rect width="1440" height="900" fill="url(#oa-violet)" />
          <rect width="1440" height="900" fill="url(#oa-coral)" />
          <rect width="1440" height="900" fill="url(#oa-sky)" />
        </g>
        <path
          d="M-120 650 C 220 500, 440 810, 760 590 C 1060 390, 1220 580, 1560 390 L 1560 960 L -120 960 Z"
          fill="url(#oa-wave)"
          className="opacity-50 dark:opacity-60"
        />
        <g
          fill="none"
          stroke="currentColor"
          className="text-black/[0.045] dark:text-white/[0.05]"
        >
          <circle cx="720" cy="450" r="290" strokeWidth="1" />
          <circle cx="720" cy="450" r="410" strokeWidth="1" strokeDasharray="4 8" />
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

const AVATAR_GRADIENTS = [
  "linear-gradient(135deg, #d97757, #c25938)",
  "linear-gradient(135deg, #10a37f, #0b7a5f)",
  "linear-gradient(135deg, #6366f1, #4f46e5)",
  "linear-gradient(135deg, #8b5cf6, #6d28d9)",
  "linear-gradient(135deg, #0ea5e9, #0369a1)",
  "linear-gradient(135deg, #ec4899, #be185d)",
];

function clientInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (name.trim().slice(0, 2) || "AP").toUpperCase();
}

function clientGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
}

function permissionRisk(id: string): { label: string; high: boolean } | null {
  if (id === "mail.send") return { label: "High impact", high: true };
  if (id === "mail.delete") return { label: "Destructive", high: true };
  if (id === "mail.compose" || id === "mail.organize") {
    return { label: "Write", high: false };
  }
  return null;
}

function Consent() {
  const searchParams = useSearchParams();
  const requestId = searchParams.get("request_id") ?? "";
  const [request, setRequest] = useState<McpConsentRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"allow" | "deny" | null>(null);
  const [allowed, setAllowed] = useState<Set<string>>(new Set());
  const [showFullUri, setShowFullUri] = useState(false);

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
      <CompactCard>
        <div className="flex flex-col items-center gap-5 py-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-red-600/20 bg-red-500/10 text-red-700 dark:border-red-400/25 dark:bg-red-500/15 dark:text-red-300">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold tracking-[-0.025em] text-[#0f0f10] dark:text-white">
              Cannot connect
            </h1>
            <p className="max-w-sm text-sm font-normal leading-relaxed text-[#5f5d60] dark:text-[#a4a1ab]">
              {error}
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-full bg-[#0f0f10] px-5 text-sm font-medium text-white transition-opacity hover:opacity-90 dark:bg-[#f5f4f6] dark:text-[#0a0a0d]"
          >
            Back to Airsend
          </Link>
        </div>
      </CompactCard>
    );
  }

  if (!request) return <Spinner />;

  const access = ACCESS[request.scope] ?? {
    title: request.resource,
    items: ["Use this Airsend service on your behalf"],
  };
  const permissions = request.permissions ?? [];
  const defaultIds = permissions.filter((p) => p.default).map((p) => p.id);
  const readPermissions = permissions.filter((p) => p.id.endsWith(".read"));
  const actPermissions = permissions.filter((p) => !p.id.endsWith(".read"));
  const splitGroups = readPermissions.length > 0 && actPermissions.length > 0;
  const allowDisabled = busy !== null || (permissions.length > 0 && allowed.size === 0);

  const isDefaultSelected =
    defaultIds.length > 0 &&
    allowed.size === defaultIds.length &&
    defaultIds.every((id) => allowed.has(id));
  const isAllSelected =
    permissions.length > 0 && allowed.size === permissions.length;
  const defaultPresetLabel =
    defaultIds.length === 1 && defaultIds[0] === "mail.read"
      ? "Read only"
      : "Default";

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

  const summaryText = (() => {
    if (!permissions.length) {
      return request.scope === "calendar"
        ? "Full calendar access"
        : request.scope === "api"
          ? "Device sign-in session"
          : `${access.title} access`;
    }
    if (allowed.size === 0) return "Select at least 1 permission";
    if (allowed.size === 1 && allowed.has("mail.read")) return "Read-only access";
    const hasHighRisk = allowed.has("mail.send") || allowed.has("mail.delete");
    return hasHighRisk
      ? `${allowed.size} of ${permissions.length} selected · includes send/trash`
      : `${allowed.size} of ${permissions.length} selected`;
  })();

  const renderPermissionRow = (p: McpPermission) => {
    const checked = allowed.has(p.id);
    const risk = permissionRisk(p.id);

    return (
      <div
        key={p.id}
        className={`flex items-start gap-3 px-3.5 py-2.5 transition-colors ${
          checked
            ? "bg-[#f4f2f4] dark:bg-white/[0.045]"
            : "bg-transparent hover:bg-[#f4f2f4]/60 dark:hover:bg-white/[0.025]"
        }`}
      >
        <Checkbox
          id={`perm-${p.id}`}
          className="mt-1 shrink-0"
          checked={checked}
          onCheckedChange={(v) => togglePermission(p.id, v === true)}
        />
        <label
          htmlFor={`perm-${p.id}`}
          className="min-w-0 flex-1 cursor-pointer leading-snug"
        >
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-[#0f0f10] dark:text-[#f5f4f6]">
              {p.label}
            </span>
            {risk && (
              <span
                className={
                  risk.high
                    ? "shrink-0 rounded-full border border-red-600/20 bg-red-500/10 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:border-red-400/25 dark:bg-red-500/15 dark:text-red-300"
                    : "shrink-0 rounded-full border border-black/[0.08] bg-black/[0.04] px-2 py-0.5 text-[11px] font-medium text-[#5f5d60] dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#a4a1ab]"
                }
              >
                {risk.label}
              </span>
            )}
          </span>
          {p.description && (
            <span className="mt-0.5 block text-xs font-normal leading-snug text-[#5f5d60] dark:text-[#a4a1ab]">
              {p.description}
            </span>
          )}
        </label>
      </div>
    );
  };

  return (
    <div className="grid w-full max-w-[860px] grid-cols-1 overflow-hidden rounded-3xl border border-black/[0.085] bg-white/[0.92] shadow-[0_2px_10px_rgba(15,15,16,0.04),0_28px_72px_-28px_rgba(15,15,16,0.18)] backdrop-blur-xl md:grid-cols-[340px_1fr] dark:border-white/[0.1] dark:bg-[#111117]/90 dark:shadow-[0_0_0_1px_rgba(255,255,255,0.04)_inset,0_32px_84px_-26px_rgba(0,0,0,0.9)]">
      {/* Left Rail: Identity & Verification */}
      <div className="flex flex-col justify-between gap-6 border-b border-black/[0.08] bg-[#f4f2f4]/80 p-6 sm:p-8 md:border-b-0 md:border-r dark:border-white/[0.09] dark:bg-white/[0.03]">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <AirsendLogo size="sm" />
            <span className="rounded-full border border-black/[0.085] px-2.5 py-0.5 text-xs font-medium text-[#5f5d60] dark:border-white/[0.1] dark:text-[#a4a1ab]">
              OAuth
            </span>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-3">
              {request.first_party ? (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0f0f10] text-white shadow-sm dark:bg-[#f5f4f6] dark:text-[#0a0a0d]">
                  <AirsendMark className="h-5 w-5" />
                </div>
              ) : (
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-semibold text-white shadow-sm"
                  style={{ background: clientGradient(request.client_name) }}
                  aria-hidden="true"
                >
                  {clientInitials(request.client_name)}
                </div>
              )}
              <span
                aria-hidden="true"
                className="w-6 border-t border-dashed border-black/20 dark:border-white/20"
              />
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-black/[0.085] bg-white text-[#0f0f10] dark:border-white/[0.1] dark:bg-[#171720] dark:text-[#f5f4f6]">
                <ScopeIcon className="h-5 w-5" strokeWidth={1.75} />
              </div>
            </div>

            <div className="space-y-2">
              <h1 className="break-words text-[22px] font-semibold leading-[1.2] tracking-[-0.03em] text-[#0f0f10] dark:text-[#f5f4f6]">
                Authorize {request.client_name}
              </h1>
              <p className="text-xs font-normal leading-relaxed text-[#5f5d60] dark:text-[#a4a1ab]">
                Wants to connect to your{" "}
                <strong className="font-medium text-[#0f0f10] dark:text-[#f5f4f6]">
                  {access.title}
                </strong>
                .
              </p>
              <div className="pt-0.5">
                {request.first_party ? (
                  <span
                    title="An app made by Airsend"
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-600/25 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                    Verified Airsend app
                  </span>
                ) : (
                  <span
                    title="The app chose this name itself"
                    className="inline-flex items-center rounded-full border border-amber-600/25 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-300"
                  >
                    Self-reported name
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Expandable Redirect Destination */}
          <div className="rounded-xl border border-black/[0.08] bg-white p-3.5 dark:border-white/[0.09] dark:bg-[#111117]">
            <button
              type="button"
              aria-expanded={showFullUri}
              onClick={() => setShowFullUri((prev) => !prev)}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <span className="flex min-w-0 items-center gap-2 font-mono text-xs text-[#3d3a40] dark:text-[#dad7df]">
                <Globe className="h-3.5 w-3.5 shrink-0 text-[#76727a] dark:text-[#8c8894]" />
                <span className="truncate">{request.redirect_host}</span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-[#76727a] transition-transform dark:text-[#8c8894] ${
                  showFullUri ? "rotate-180" : ""
                }`}
              />
            </button>
            {showFullUri ? (
              <div className="mt-2 break-all border-t border-black/[0.06] pt-2 font-mono text-xs font-normal text-[#5f5d60] dark:border-white/[0.08] dark:text-[#a4a1ab]">
                {request.redirect_uri}
              </div>
            ) : (
              <p className="mt-1 text-xs font-normal text-[#76727a] dark:text-[#8c8894]">
                Tap to inspect full redirect URL
              </p>
            )}
          </div>
        </div>

        <div className="space-y-3 pt-2">
          {request.email && (
            <div className="flex items-center gap-2 rounded-xl border border-black/[0.08] bg-white px-3 py-2.5 dark:border-white/[0.09] dark:bg-[#111117]">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
              <span className="shrink-0 text-xs font-normal text-[#76727a] dark:text-[#8c8894]">
                Signed in as
              </span>
              <span className="min-w-0 truncate text-xs font-medium text-[#0f0f10] dark:text-[#f5f4f6]">
                {request.email}
              </span>
            </div>
          )}

          <p className="flex items-start gap-2 text-xs font-normal leading-relaxed text-[#76727a] dark:text-[#8c8894]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              Only allow apps you started connecting yourself. Remove access any
              time in{" "}
              <span className="font-medium text-[#3d3a40] dark:text-[#dad7df]">
                Settings → AI connectors
              </span>
              .
            </span>
          </p>
        </div>
      </div>

      {/* Right Column: Permissions & Actions */}
      <div className="flex flex-col justify-between gap-6 p-6 sm:p-8">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5f5d60] dark:text-[#a4a1ab]">
              {permissions.length > 0 ? "Choose permissions" : "What this allows"}
            </span>

            {permissions.length > 1 && defaultIds.length > 0 && (
              <div className="flex items-center gap-0.5 rounded-full border border-black/[0.08] bg-[#f4f2f4] p-0.5 text-xs dark:border-white/[0.09] dark:bg-white/[0.045]">
                <button
                  type="button"
                  onClick={() => setAllowed(new Set(defaultIds))}
                  className={`rounded-full px-2.5 py-0.5 font-medium transition-colors ${
                    isDefaultSelected
                      ? "border border-black/[0.08] bg-white text-[#0f0f10] shadow-sm dark:border-white/[0.12] dark:bg-[#1a1a24] dark:text-[#f5f4f6]"
                      : "text-[#5f5d60] hover:text-[#0f0f10] dark:text-[#a4a1ab] dark:hover:text-[#f5f4f6]"
                  }`}
                >
                  {defaultPresetLabel}
                </button>
                <button
                  type="button"
                  onClick={() => setAllowed(new Set(permissions.map((p) => p.id)))}
                  className={`rounded-full px-2.5 py-0.5 font-medium transition-colors ${
                    isAllSelected
                      ? "border border-black/[0.08] bg-white text-[#0f0f10] shadow-sm dark:border-white/[0.12] dark:bg-[#1a1a24] dark:text-[#f5f4f6]"
                      : "text-[#5f5d60] hover:text-[#0f0f10] dark:text-[#a4a1ab] dark:hover:text-[#f5f4f6]"
                  }`}
                >
                  Full
                </button>
              </div>
            )}
          </div>

          {permissions.length > 0 ? (
            splitGroups ? (
              <div className="space-y-4">
                <div>
                  <div className="mb-1.5 text-xs font-medium text-[#76727a] dark:text-[#8c8894]">
                    Read access
                  </div>
                  <div className="divide-y divide-black/[0.07] overflow-hidden rounded-xl border border-black/[0.085] dark:divide-white/[0.08] dark:border-white/[0.1]">
                    {readPermissions.map(renderPermissionRow)}
                  </div>
                </div>
                <div>
                  <div className="mb-1.5 text-xs font-medium text-[#76727a] dark:text-[#8c8894]">
                    Act on your behalf
                  </div>
                  <div className="divide-y divide-black/[0.07] overflow-hidden rounded-xl border border-black/[0.085] dark:divide-white/[0.08] dark:border-white/[0.1]">
                    {actPermissions.map(renderPermissionRow)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-black/[0.07] overflow-hidden rounded-xl border border-black/[0.085] dark:divide-white/[0.08] dark:border-white/[0.1]">
                {permissions.map(renderPermissionRow)}
              </div>
            )
          ) : null}

          {access.items.length > 0 && (
            <ul className="divide-y divide-black/[0.07] overflow-hidden rounded-xl border border-black/[0.085] dark:divide-white/[0.08] dark:border-white/[0.1]">
              {access.items.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 px-4 py-3.5 text-sm font-normal leading-relaxed text-[#3d3a40] dark:text-[#dad7df]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Decision Footer */}
        <div className="space-y-3 border-t border-black/[0.08] pt-4 dark:border-white/[0.09]">
          <div className="text-xs font-normal text-[#5f5d60] dark:text-[#a4a1ab]">
            {summaryText}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => decide(false)}
              className="inline-flex h-10 items-center justify-center rounded-full border border-black/[0.16] bg-transparent text-sm font-medium text-[#0f0f10] transition-colors hover:bg-[#f4f2f4] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.2] dark:text-[#f5f4f6] dark:hover:bg-white/[0.06]"
            >
              {busy === "deny" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Deny
            </button>

            <button
              type="button"
              disabled={allowDisabled}
              onClick={() => decide(true)}
              className="inline-flex h-10 items-center justify-center rounded-full bg-[#0f0f10] text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#f5f4f6] dark:text-[#0a0a0d]"
            >
              {busy === "allow" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Allow access
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CompactCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex w-full max-w-[460px] flex-col gap-5 rounded-3xl border border-black/[0.085] bg-white/[0.92] p-8 shadow-[0_2px_10px_rgba(15,15,16,0.04),0_28px_72px_-28px_rgba(15,15,16,0.18)] backdrop-blur-xl dark:border-white/[0.1] dark:bg-[#111117]/90 dark:shadow-[0_0_0_1px_rgba(255,255,255,0.04)_inset,0_32px_84px_-26px_rgba(0,0,0,0.9)]">
      <div className="flex justify-center">
        <AirsendLogo size="sm" />
      </div>
      {children}
    </div>
  );
}

function Spinner() {
  return (
    <CompactCard>
      <div className="flex flex-col items-center justify-center gap-3 py-10">
        <Loader2 className="h-6 w-6 animate-spin text-[#0f0f10] dark:text-white" />
        <p className="text-xs font-normal text-[#76727a] dark:text-[#8c8894]">
          Loading authorization request...
        </p>
      </div>
    </CompactCard>
  );
}
