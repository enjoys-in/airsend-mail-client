import { privateMetadata } from "@/lib/meta/MetaTags";

export const metadata = privateMetadata("Authorize App");

export default function OAuthAuthorizeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
