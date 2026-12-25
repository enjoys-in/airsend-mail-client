import { Loader2 } from "lucide-react";

/** The Files loading state: a spinner in the middle of the page. */
export function FilesSpinner() {
	return (
		<div className="flex h-full w-full items-center justify-center">
			<Loader2 className="size-6 animate-spin text-muted-foreground" />
		</div>
	);
}
