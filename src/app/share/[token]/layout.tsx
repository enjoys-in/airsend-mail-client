import { privateMetadata } from "@/lib/meta/MetaTags";

// A shared file or folder, opened from its public link: keep it out of search results.
export const metadata = privateMetadata("Shared with you");

export default function Layout({ children }: { children: React.ReactNode }) {
	return children;
}
