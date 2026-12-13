import { privateMetadata } from "@/lib/meta/MetaTags";

// Signed-in / token-only area: keep it out of search results.
export const metadata = privateMetadata("Accept invitation");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
