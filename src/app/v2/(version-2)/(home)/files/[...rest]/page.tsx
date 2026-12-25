import Link from "next/link";
import { withFilesBasePath } from "@/app/v2/(version-2)/(home)/files/_lib/base-path";

// Any other address under /v2/files.
export default function FilesNotFound() {
	return (
		<div className="flex h-full items-center justify-center">
			<div className="text-center">
				<h1 className="text-6xl font-bold">404</h1>
				<p className="text-muted-foreground mt-4 text-xl">Page not found</p>
				<Link href={withFilesBasePath("/")} className="text-primary mt-6 inline-block text-lg underline">
					Return Home
				</Link>
			</div>
		</div>
	);
}
