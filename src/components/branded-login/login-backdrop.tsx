import { cn } from "@/lib/utils";

/** Light / dark forced (the h-panel preview), or undefined to follow the page's theme (the real login). */
export type LoginMode = "light" | "dark" | undefined;

const BACKDROP_BG = {
  auto: "bg-[#fafafa] dark:bg-[#09090d]",
  light: "bg-[#fafafa]",
  dark: "bg-[#09090d]",
} as const;

/**
 * AirSend's abstract login backdrop (grid, glows, ribbons). `contained`: fills its parent instead of the window
 * (the branding preview).
 */
export function LoginAbstractBackdrop({ mode, contained }: { mode?: LoginMode; contained?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none inset-0 overflow-hidden", contained ? "absolute" : "fixed", BACKDROP_BG[mode ?? "auto"])}
    >
      {/* Subtle architectural graph grid fading radially */}
      <div
        className="absolute inset-0 opacity-60 dark:opacity-50"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(120,120,140,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(120,120,140,0.08) 1px, transparent 1px)",
          backgroundSize: "52px 52px",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 70% at 50% 45%, #000 30%, transparent 100%)",
          maskImage:
            "radial-gradient(ellipse 80% 70% at 50% 45%, #000 30%, transparent 100%)",
        }}
      />

      {/* Full-bleed layered abstract SVG ribbons + gradient glows */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Ambient radial gradient pools (adaptive opacity via classes) */}
          <radialGradient id="lg-glow-violet" cx="18%" cy="18%" r="48%">
            <stop offset="0%" stopColor="#6d55c7" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#8b5cf6" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#6d55c7" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="lg-glow-coral" cx="84%" cy="16%" r="46%">
            <stop offset="0%" stopColor="#f0645e" stopOpacity="0.28" />
            <stop offset="55%" stopColor="#f472b6" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#f0645e" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="lg-glow-sky" cx="76%" cy="84%" r="52%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.26" />
            <stop offset="60%" stopColor="#38bdf8" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="lg-glow-mint" cx="16%" cy="86%" r="44%">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </radialGradient>

          {/* Layered silk ribbon gradients */}
          <linearGradient id="lg-wave-a" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.22" />
            <stop offset="50%" stopColor="#a855f7" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#ec4899" stopOpacity="0.14" />
          </linearGradient>
          <linearGradient id="lg-wave-b" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.18" />
            <stop offset="55%" stopColor="#6366f1" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.1" />
          </linearGradient>
          <linearGradient id="lg-stroke-arc" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0" />
            <stop offset="50%" stopColor="#8b5cf6" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#f0645e" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="lg-stroke-arc-2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
            <stop offset="50%" stopColor="#6366f1" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Soft ambient gradient orbs */}
        <g className="opacity-70 dark:opacity-100">
          <rect width="1440" height="900" fill="url(#lg-glow-violet)" />
          <rect width="1440" height="900" fill="url(#lg-glow-coral)" />
          <rect width="1440" height="900" fill="url(#lg-glow-sky)" />
          <rect width="1440" height="900" fill="url(#lg-glow-mint)" />
        </g>

        {/* Layered abstract organic ribbons */}
        <path
          d="M-120 620 C 180 470, 420 790, 740 580 C 1030 390, 1210 560, 1560 360 L 1560 960 L -120 960 Z"
          fill="url(#lg-wave-a)"
          className="opacity-45 dark:opacity-55"
        />
        <path
          d="M-140 710 C 210 560, 480 860, 820 650 C 1110 470, 1280 680, 1580 510 L 1580 960 L -140 960 Z"
          fill="url(#lg-wave-b)"
          className="opacity-40 dark:opacity-50"
        />

        {/* Delicate floating contour lines */}
        <path
          d="M-80 260 C 280 80, 560 340, 880 180 C 1120 60, 1290 190, 1520 90"
          fill="none"
          stroke="url(#lg-stroke-arc)"
          strokeWidth="1.5"
          className="opacity-65 dark:opacity-80"
        />
        <path
          d="M-80 310 C 260 140, 580 400, 910 230 C 1160 100, 1310 240, 1520 140"
          fill="none"
          stroke="url(#lg-stroke-arc-2)"
          strokeWidth="1.2"
          className="opacity-55 dark:opacity-70"
        />
        <path
          d="M-100 660 C 220 510, 490 820, 810 610 C 1090 430, 1260 620, 1560 440"
          fill="none"
          stroke="url(#lg-stroke-arc)"
          strokeWidth="1.2"
          className="opacity-50 dark:opacity-65"
        />

        {/* Geometric orbital rings echoing the Airsend pinwheel */}
        <g
          fill="none"
          stroke="currentColor"
          className="text-black/[0.05] dark:text-white/[0.055]"
        >
          <circle cx="720" cy="450" r="245" strokeWidth="1" />
          <circle cx="720" cy="450" r="345" strokeWidth="1" strokeDasharray="4 8" />
          <circle cx="720" cy="450" r="460" strokeWidth="1" />
        </g>

        {/* Subtle geometric diamond accents */}
        <g className="fill-indigo-500/20 dark:fill-indigo-400/25">
          <circle cx="240" cy="210" r="3" />
          <circle cx="1180" cy="250" r="2.5" />
          <circle cx="1090" cy="690" r="3.5" />
          <circle cx="310" cy="680" r="2.5" />
        </g>
      </svg>
    </div>
  );
}
