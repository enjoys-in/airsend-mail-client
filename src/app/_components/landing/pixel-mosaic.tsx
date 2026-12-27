"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";

interface PixelMosaicProps {
  /** Position fade direction: "hero" glows around bottom/sides behind mockup; "footer" sits softly along bottom edge. */
  variant?: "hero" | "footer" | "top";
  className?: string;
}

const LIGHT_PALETTE = [
  "#FDE4D6", // warm peach
  "#FBCFD8", // soft blush
  "#E9D7FC", // pale lavender
  "#D4E4FD", // sky mist
  "#D0EFE4", // soft mint
  "#FCE9D2", // apricot cream
  "#F4D4EA", // rose quartz
  "#E0E3FD", // periwinkle
];

const DARK_PALETTE = [
  "#3B2420", // muted terracotta
  "#3F2233", // dusty plum
  "#2B2447", // twilight violet
  "#1B2B44", // deep slate blue
  "#19342D", // muted forest
  "#3A2A1E", // warm amber dusk
  "#3A2037", // mauve shadow
  "#23284A", // indigo night
];

// Deterministic hash so SSR and client match byte-for-byte with zero hydration drift.
function hash(a: number, b: number, seed: number) {
  let n = (a * 374761393 + b * 668265263 + seed * 1442695041) | 0;
  n = ((n ^ (n >> 13)) * 1274126177) | 0;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function PixelMosaic({ variant = "hero", className }: PixelMosaicProps) {
  const cols = variant === "hero" ? 28 : 30;
  const rows = variant === "footer" ? 5 : variant === "top" ? 4 : 8;
  const seed = variant === "hero" ? 11 : variant === "footer" ? 29 : 7;

  const tiles = useMemo(() => {
    const out: Array<{
      key: string;
      light: string;
      dark: string;
      op: number;
      darkOp: number;
    }> = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const h1 = hash(r, c, seed);
        const h2 = hash(c, r, seed + 5);
        const centerDist = Math.abs(c / (cols - 1) - 0.5) * 2; // 0 center -> 1 edge
        const vNorm = r / Math.max(rows - 1, 1);

        let weight = 0;
        if (variant === "hero") {
          // Stronger along edges and bottom behind the product window, gentle fade in middle.
          const edgeBoost = Math.pow(centerDist, 1.35) * 0.9 + 0.18;
          const verticalBoost = 0.25 + vNorm * 0.75;
          weight = edgeBoost * verticalBoost;
        } else if (variant === "footer") {
          // Soft gradient rising from bottom edge across the footer width.
          const verticalBoost = Math.pow(vNorm, 0.85);
          const edgeBoost = 0.55 + Math.pow(centerDist, 1.2) * 0.5;
          weight = verticalBoost * edgeBoost;
        } else {
          // Very faint warm/lavender dusting near top corners.
          weight = (1 - vNorm) * (0.2 + Math.pow(centerDist, 1.6) * 0.8);
        }

        const paletteIndex = Math.floor(
          ((c / cols) * 0.75 + h1 * 0.25) * LIGHT_PALETTE.length
        ) % LIGHT_PALETTE.length;

        const visible = h2 < Math.min(0.95, weight + 0.08);
        const op = visible ? Math.min(0.78, Math.max(0.08, weight * (0.35 + h1 * 0.6))) : 0;
        const darkOp = visible ? Math.min(0.68, Math.max(0.08, weight * (0.3 + h1 * 0.58))) : 0;

        out.push({
          key: `${r}-${c}`,
          light: LIGHT_PALETTE[paletteIndex],
          dark: DARK_PALETTE[paletteIndex],
          op: Number(op.toFixed(3)),
          darkOp: Number(darkOp.toFixed(3)),
        });
      }
    }
    return out;
  }, [cols, rows, seed, variant]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none select-none grid gap-1.5 overflow-hidden",
        className
      )}
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
      }}
    >
      {tiles.map((t) => (
        <div
          key={t.key}
          className="mosaic-tile"
          style={
            {
              "--tile-light": t.light,
              "--tile-dark": t.dark,
              "--tile-opacity": t.op,
              "--tile-dark-opacity": t.darkOp,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
