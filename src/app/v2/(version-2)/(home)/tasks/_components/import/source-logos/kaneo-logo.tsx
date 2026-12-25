import type { SourceLogoProps } from "./source-logo-size";
import { cn } from "../../../_lib/cn";

export function KaneoLogo({ size }: SourceLogoProps) {
  return (
    <img
      src="/android-chrome-192x192.png"
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cn(
        "shrink-0",
        size === "sm" ? "size-[22px] rounded-[5px]" : "size-7 rounded-md",
      )}
    />
  );
}
