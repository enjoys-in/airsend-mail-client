import type { ReactNode } from "react";
import { Clock } from "lucide-react";

export function ViewEmpty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
	return (
		<div className="flex h-full flex-col items-center justify-center px-4 py-24 text-center">
			<div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground/50 [&_svg]:size-6">
				{icon}
			</div>
			<p className="text-sm font-medium text-muted-foreground">{title}</p>
			{children && <div className="mt-1 max-w-sm text-xs text-muted-foreground/60">{children}</div>}
		</div>
	);
}

/** A view the service doesn't offer (an older files service): said plainly instead of an error. */
export function NotSupportedHere({ what }: { what: string }) {
	return (
		<ViewEmpty icon={<Clock />} title={`${what} isn't available for this storage yet`}>
			The files service needs an update for it. Everything else works as before.
		</ViewEmpty>
	);
}
