import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

/** "high" / "low" as the API stores a mail's priority ("urgent" is high); anything else is normal and shows nothing. */
export function mailPriority(value: unknown): "high" | "low" | null {
    const v = String(value ?? "").toLowerCase();
    if (v === "high" || v === "urgent") return "high";
    if (v === "low") return "low";
    return null;
}

/** The mark before a subject: red up arrow for high priority, a quiet down arrow for low; nothing for normal. */
export function PriorityMark({ priority, className, withLabel = false }: { priority: unknown; className?: string; withLabel?: boolean }) {
    const p = mailPriority(priority);
    if (!p) return null;
    const label = p === "high" ? "High priority" : "Low priority";
    const Icon = p === "high" ? ArrowUp : ArrowDown;
    return (
        <span
            title={label}
            aria-label={label}
            className={cn(
                "inline-flex shrink-0 items-center gap-0.5 font-medium",
                p === "high" ? "text-red-600 dark:text-red-400" : "text-sky-600/80 dark:text-sky-400/80",
                className,
            )}
        >
            <Icon className="h-3.5 w-3.5" strokeWidth={2.5} />
            {withLabel && <span className="text-xs">{label}</span>}
        </span>
    );
}
