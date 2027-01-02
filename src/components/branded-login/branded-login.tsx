/* eslint-disable @next/next/no-img-element -- organization assets live on the API's storage, any host */
import type * as React from "react";
import { cn } from "@/lib/utils";
import { AirsendMark } from "@/components/shared/airsend-logo";
import { computeAccentTokens, isValidHexColor } from "@/lib/themes/theme-catalog";
import { hexToHslTriplet } from "@/lib/themes/appearance";
import { safeUrl, type Branding } from "@/lib/branding/types";
import { LoginAbstractBackdrop, type LoginMode } from "./login-backdrop";

/**
 * The sign-in screen, in AirSend's look or in an organization's (custom webmail address). No hooks and no client-only
 * code, so the real login (a server page) and the h-panel preview (a client page, fed with unsaved values) render the
 * same thing. `brand` null is AirSend's own login, unchanged.
 */

export interface LoginBrand {
  orgName: string;
  branding: Branding;
  /** Show the "Powered by AirSend" footer. */
  poweredBy: boolean;
}

export type { LoginMode };

export { safeUrl };

/** The light and dark palettes of globals.css, set inline when the preview forces a mode whatever the page's theme. */
const PALETTE: Record<"light" | "dark", Record<string, string>> = {
  light: {
    "--background": "0 0% 100%",
    "--foreground": "240 10% 3.9%",
    "--card": "0 0% 100%",
    "--card-foreground": "240 10% 3.9%",
    "--popover": "0 0% 100%",
    "--popover-foreground": "240 10% 3.9%",
    "--primary": "240 5.9% 10%",
    "--primary-foreground": "0 0% 98%",
    "--secondary": "240 4.8% 95.9%",
    "--secondary-foreground": "240 5.9% 10%",
    "--muted": "240 4.8% 95.9%",
    "--muted-foreground": "240 3.8% 46.1%",
    "--accent": "240 4.8% 95.9%",
    "--accent-foreground": "240 5.9% 10%",
    "--border": "240 5.9% 90%",
    "--input": "240 5.9% 90%",
    "--ring": "240 10% 3.9%",
  },
  dark: {
    "--background": "240 10% 3.9%",
    "--foreground": "0 0% 98%",
    "--card": "240 10% 3.9%",
    "--card-foreground": "0 0% 98%",
    "--popover": "240 10% 3.9%",
    "--popover-foreground": "0 0% 98%",
    "--primary": "0 0% 98%",
    "--primary-foreground": "240 5.9% 10%",
    "--secondary": "240 3.7% 15.9%",
    "--secondary-foreground": "0 0% 98%",
    "--muted": "240 3.7% 15.9%",
    "--muted-foreground": "240 5% 64.9%",
    "--accent": "240 3.7% 15.9%",
    "--accent-foreground": "0 0% 98%",
    "--border": "240 3.7% 15.9%",
    "--input": "240 3.7% 15.9%",
    "--ring": "240 4.9% 83.9%",
  },
};

/** The accent as the primary-button / link / focus-ring variables, for one mode. Empty when there is no valid colour. */
export function accentVariables(hex: string | null | undefined, isDark: boolean): Record<string, string> {
  if (!hex || !isValidHexColor(hex)) return {};
  const tokens = computeAccentTokens(hex, isDark);
  const accent = hexToHslTriplet(tokens.hex);
  return { "--primary": accent, "--primary-foreground": hexToHslTriplet(tokens.contrast), "--ring": accent };
}

const SCOPE = "as-brand-scope";

/** Following the page's theme: the accent for light, and for dark under `.dark`. Values are numbers we computed. */
function accentCss(hex: string | null | undefined): string {
  const rule = (vars: Record<string, string>) =>
    Object.entries(vars)
      .map(([k, v]) => `${k}:${v}`)
      .join(";");
  const light = accentVariables(hex, false);
  if (!Object.keys(light).length) return "";
  return `.${SCOPE}{${rule(light)}}.dark .${SCOPE}{${rule(accentVariables(hex, true))}}`;
}

const CARD = {
  auto: "border-black/[0.08] bg-white/80 shadow-[0_24px_64px_-24px_rgba(15,15,16,0.14)] dark:border-white/[0.1] dark:bg-[#111116]/80 dark:shadow-[0_28px_72px_-24px_rgba(0,0,0,0.8)]",
  light: "border-black/[0.08] bg-white/80 shadow-[0_24px_64px_-24px_rgba(15,15,16,0.14)]",
  dark: "border-white/[0.1] bg-[#111116]/80 shadow-[0_28px_72px_-24px_rgba(0,0,0,0.8)]",
} as const;

const SCRIM = {
  auto: "bg-white/25 dark:bg-black/45",
  light: "bg-white/25",
  dark: "bg-black/45",
} as const;

function BannerBackdrop({ url, mode, contained }: { url: string; mode?: LoginMode; contained?: boolean }) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none inset-0 overflow-hidden", contained ? "absolute" : "fixed")}>
      <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(url)})` }} />
      <div className={cn("absolute inset-0", SCRIM[mode ?? "auto"])} />
    </div>
  );
}

/** The organization's logo (light / dark by theme), or its name when it has none. */
export function BrandLogo({ brand, mode, className }: { brand: LoginBrand; mode?: LoginMode; className?: string }) {
  const light = safeUrl(brand.branding.logo_light_url);
  const dark = safeUrl(brand.branding.logo_dark_url) ?? light;
  const lightSrc = light ?? dark;
  const imgClass = cn("h-10 max-w-[220px] object-contain", className);
  const alt = brand.orgName || "Logo";
  if (!lightSrc || !dark) {
    return brand.orgName ? <span className="text-lg font-semibold tracking-tight text-foreground">{brand.orgName}</span> : null;
  }
  if (mode) return <img src={mode === "dark" ? dark : lightSrc} alt={alt} className={imgClass} />;
  if (lightSrc === dark) return <img src={lightSrc} alt={alt} className={imgClass} />;
  return (
    <>
      <img src={lightSrc} alt={alt} className={cn(imgClass, "dark:hidden")} />
      <img src={dark} alt={alt} className={cn(imgClass, "hidden dark:block")} />
    </>
  );
}

/** Logo, title and welcome text above the sign-in fields (in place of AirSend's logo and "Welcome"). */
export function LoginBrandHeader({ brand, mode }: { brand: LoginBrand; mode?: LoginMode }) {
  const title = brand.branding.title || (brand.orgName ? `Sign in to ${brand.orgName}` : "Welcome");
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <div className="flex min-h-10 items-center justify-center">
        <BrandLogo brand={brand} mode={mode} />
      </div>
      <h1 className="text-xl font-bold text-foreground">{title}</h1>
      {brand.branding.welcome_text && <p className="text-balance text-xs text-muted-foreground">{brand.branding.welcome_text}</p>}
    </div>
  );
}

/** Support / privacy links and the "Powered by AirSend" footer under the card. */
function BrandFooter({ brand }: { brand: LoginBrand }) {
  const support = safeUrl(brand.branding.support_url);
  const privacy = safeUrl(brand.branding.privacy_url);
  if (!support && !privacy && !brand.poweredBy) return null;
  const link = "transition-colors hover:text-primary hover:underline underline-offset-4";
  return (
    <footer className="relative z-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {support && (
        <a href={support} target="_blank" rel="noopener noreferrer" className={link}>
          Help &amp; support
        </a>
      )}
      {privacy && (
        <a href={privacy} target="_blank" rel="noopener noreferrer" className={link}>
          Privacy
        </a>
      )}
      {brand.poweredBy && (
        <a href="https://airsend.in" target="_blank" rel="noopener" className={cn("inline-flex items-center gap-1", link)}>
          Powered by <AirsendMark className="h-3 w-3" /> AirSend
        </a>
      )}
    </footer>
  );
}

export function LoginScreen({
  brand,
  mode,
  contained,
  className,
  children,
}: {
  brand: LoginBrand | null;
  /** Force light or dark (the preview); undefined follows the page's theme. */
  mode?: LoginMode;
  /** Fill the parent instead of the window (the preview). */
  contained?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const banner = brand ? safeUrl(brand.branding.banner_url) : null;
  const css = brand && !mode ? accentCss(brand.branding.accent_color) : "";
  const style: React.CSSProperties | undefined = mode
    ? ({ ...PALETTE[mode], ...(brand ? accentVariables(brand.branding.accent_color, mode === "dark") : {}) } as React.CSSProperties)
    : undefined;

  return (
    <div
      suppressHydrationWarning
      style={style}
      className={cn(
        "relative flex flex-col items-center justify-center gap-6 overflow-hidden p-6 md:p-10",
        contained ? "h-full min-h-[520px] text-foreground" : "min-h-svh",
        brand && SCOPE,
        mode === "dark" && "dark",
        className
      )}
    >
      {css && <style>{css}</style>}
      {banner ? <BannerBackdrop url={banner} mode={mode} contained={contained} /> : <LoginAbstractBackdrop mode={mode} contained={contained} />}

      <div className={cn("relative z-10 w-full max-w-sm rounded-2xl border p-7 backdrop-blur-xl", CARD[mode ?? "auto"])}>{children}</div>

      {brand && <BrandFooter brand={brand} />}
    </div>
  );
}
