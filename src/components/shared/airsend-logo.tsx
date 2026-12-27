import { cn } from "@/lib/utils";

const BLADE_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

interface AirsendMarkProps {
  className?: string;
}

/**
 * Pure vector 8-blade Airsend pinwheel icon.
 * Inherits color via `currentColor` for crisp rendering on any light, dark, or accent surface.
 */
export function AirsendMark({ className }: AirsendMarkProps) {
  return (
    <svg
      viewBox="4 4 56 56"
      fill="currentColor"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <circle cx="32" cy="32" r="3" />
      {BLADE_ANGLES.map((deg) => (
        <path
          key={deg}
          d="M32 23.5 L32 6 L41 18.2 Z"
          transform={`rotate(${deg} 32 32)`}
        />
      ))}
    </svg>
  );
}

interface AirsendLogoProps {
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
  showWordmark?: boolean;
}

// Sized to fit comfortably inside the compact h-14 (56px) navbar without increasing header height.
const SIZE_MAP = {
  xs: { icon: "h-4 w-4", text: "text-[14px]", gap: "gap-1.5" },
  sm: { icon: "h-5 w-5", text: "text-[16px]", gap: "gap-1.5" },
  md: { icon: "h-6 w-6", text: "text-[19px]", gap: "gap-2" },
  lg: { icon: "h-7 w-7", text: "text-[23px]", gap: "gap-2.5" },
} as const;

/**
 * Reusable vector Airsend pinwheel mark + editorial wordmark.
 * Renders cleanly with zero raster blur or baked-in subtext at any DPI
 * and automatically follows light/dark ink via `currentColor`.
 */
export function AirsendLogo({
  size = "md",
  className,
  showWordmark = true,
}: AirsendLogoProps) {
  const s = SIZE_MAP[size];

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center text-[#0f0f10] dark:text-[#f5f4f6]",
        s.gap,
        className
      )}
    >
      <AirsendMark
        className={cn(
          "transition-transform duration-500 ease-out group-hover/logo:rotate-45",
          s.icon
        )}
      />

      {showWordmark && (
        <span
          className={cn(
            "select-none leading-none tracking-[-0.04em] !font-semibold",
            s.text
          )}
        >
          airsend
        </span>
      )}
    </span>
  );
}
