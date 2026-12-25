import { redirect } from "next/navigation";
import { withTasksBasePath } from "@tasks/_lib/base-path";

// Tasks has no sign-in screen: it runs inside the AirSend shell, and the session is established
// by `ensureSession` in the signed-in layout. Every legacy `/auth/*` URL (old bookmarks, the
// invite / device / MCP flows that still link here) just continues to where it was going.
export default async function LegacyAuthPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { redirect: target } = await searchParams;
  const path = typeof target === "string" ? target : undefined;
  const safe = path?.startsWith("/") && !path.includes("//") ? path : undefined;
  redirect(withTasksBasePath(safe ?? "/dashboard"));
}
