import Link from "next/link"
import { APP_VERSION, RELEASE_HIGHLIGHT } from "@/constants/version"

export default function PromoBanner() {
  return (
    <div className="relative isolate flex items-center justify-center overflow-hidden border-b border-black/[0.06] bg-gradient-to-r from-[#fef6ee] via-[#f8f5fc] to-[#eef6fd] px-4 py-2 text-center dark:border-white/[0.07] dark:from-[#171214] dark:via-[#121118] dark:to-[#10151c]">
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs font-normal tracking-[-0.005em] text-[#3d3a40] dark:text-[#b9b6be]">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-1.5 w-1.5 rounded-full bg-[#e84c45] dark:bg-[#f0645e]"
            aria-hidden="true"
          />
          <strong className="font-semibold text-[#0f0f10] dark:text-white">
            v{APP_VERSION}
          </strong>
        </span>
        <span aria-hidden="true" className="text-black/25 dark:text-white/25">
          ·
        </span>
        <span>{RELEASE_HIGHLIGHT}</span>
        <Link
          href="/change-logs"
          className="font-medium text-[#0f0f10] underline decoration-black/25 underline-offset-4 transition-colors hover:decoration-[#0f0f10] dark:text-white dark:decoration-white/30 dark:hover:decoration-white"
        >
          Read more
        </Link>
      </div>
    </div>
  )
}