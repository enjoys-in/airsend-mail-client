"use client"

import { cn } from "@/lib/utils"
import { CATEGORY_CHIP_CLASSES, CATEGORY_LABELS, categoryOf } from "@/lib/mail/mail-categories"

/** A mail row's inbox category (Promotions, Social, Updates) as a small chip; Primary has none. */
export function CategoryChip({ tags, className }: { tags: readonly string[] | null | undefined; className?: string }) {
  const category = categoryOf(tags)
  if (category === "primary") return null
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[10px] font-medium leading-none ring-1 ring-inset",
        CATEGORY_CHIP_CLASSES[category],
        className,
      )}
    >
      {CATEGORY_LABELS[category]}
    </span>
  )
}
