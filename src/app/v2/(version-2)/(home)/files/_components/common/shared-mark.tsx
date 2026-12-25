import { Link2, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { sharingLabel, sharingOf } from "@/app/v2/(version-2)/(home)/files/_lib/sharing";

/** A small "Shared" mark next to an item's name: people (and a link), or only a public link. Nothing when not shared. */
export function SharedMark({ item, className }: { item: { sharing?: unknown }; className?: string }) {
	const sharing = sharingOf(item);
	if (!sharing) return null;
	const label = sharingLabel(sharing);
	const Icon = sharing.people > 0 ? Users : Link2;
	return (
		<span title={label} aria-label={label} role="img" className={cn("inline-flex shrink-0 text-muted-foreground", className)}>
			<Icon className="size-3" aria-hidden />
		</span>
	);
}
