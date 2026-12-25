"use client";

import { ServiceUnavailable } from "@/app/v2/(version-2)/(home)/files/_components/service-unavailable";
import { isServiceUnavailable } from "@/app/v2/(version-2)/(home)/files/_lib/service-unavailable";
import { withFilesBasePath } from "@/app/v2/(version-2)/(home)/files/_lib/base-path";

export default function FilesError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
	if (isServiceUnavailable(error)) return <ServiceUnavailable onRetry={reset} />;
	return (
		<div className="flex h-full items-center justify-center p-4">
			<div className="max-w-md text-center">
				<h1 className="text-2xl font-bold text-red-600">Oops! Something went wrong</h1>
				<p className="text-muted-foreground mt-4">{error.message}</p>
				<div className="mt-4 space-x-2">
					<button
						onClick={() => window.location.reload()}
						className="bg-primary text-primary-foreground rounded px-4 py-2"
					>
						Reload Page
					</button>
					<a href={withFilesBasePath("/")} className="text-primary underline">
						Go Home
					</a>
				</div>
			</div>
		</div>
	);
}
