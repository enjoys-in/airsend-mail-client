import { privateMetadata } from "@/lib/meta/MetaTags";

// A guest's own booking, opened from the link in their invitation: token-only, kept out of search results.
export const metadata = privateMetadata("Your booking");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
