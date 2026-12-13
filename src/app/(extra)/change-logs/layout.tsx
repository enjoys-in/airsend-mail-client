import { pageMetadata } from "@/lib/meta/MetaTags";

// The page itself is a client component, which can't export metadata, so it lives here.
export const metadata = pageMetadata("changeLogs");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
