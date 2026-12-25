import { APP_VERSION } from "@/constants/version";

// What a support request carries about where it came from, so our team doesn't have to ask. Only harmless facts:
// the app version, the page (path only: a query string or hash can hold a token), the browser and OS, the language,
// and who is asking. Never cookies, tokens, storage contents or message contents.

export interface SupportUser {
  name?: string;
  email?: string;
  /** Organization name (`tenant_name`), when signed in to one. */
  org?: string;
}

export interface SupportContext {
  version: string;
  route: string;
  browser: string;
  os: string;
  language: string;
  email: string;
  org: string;
}

/** Browser name and major version from the user agent string (the UA-CH API isn't available everywhere). */
function browserName(ua: string): string {
  const pick = (re: RegExp, name: string) => {
    const m = ua.match(re);
    return m ? `${name} ${m[1]}` : null;
  };
  return (
    pick(/Edg\/(\d+)/, "Edge") ??
    pick(/OPR\/(\d+)/, "Opera") ??
    pick(/Firefox\/(\d+)/, "Firefox") ??
    pick(/Chrome\/(\d+)/, "Chrome") ??
    pick(/Version\/(\d+)[\d.]* .*Safari/, "Safari") ??
    "Unknown browser"
  );
}

function osName(ua: string): string {
  if (/Windows NT/.test(ua)) return "Windows";
  if (/Android/.test(ua)) return "Android";
  if (/iPhone|iPad|iPod/.test(ua)) return "iOS";
  if (/Mac OS X/.test(ua)) return "macOS";
  if (/CrOS/.test(ua)) return "ChromeOS";
  if (/Linux/.test(ua)) return "Linux";
  return "Unknown OS";
}

export function supportContext(user: SupportUser): SupportContext {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  return {
    version: APP_VERSION,
    route: typeof window === "undefined" ? "" : window.location.pathname,
    browser: browserName(ua),
    os: osName(ua),
    language: typeof navigator === "undefined" ? "" : navigator.language,
    email: user.email || "not signed in",
    org: user.org || "none",
  };
}

/** The context as labelled lines, for the review step and the end of a request. */
export function contextLines(ctx: SupportContext): [string, string][] {
  return [
    ["App version", ctx.version],
    ["Page", ctx.route],
    ["Browser", `${ctx.browser} on ${ctx.os}`],
    ["Language", ctx.language],
    ["Signed in as", ctx.email],
    ["Organization", ctx.org],
  ];
}
