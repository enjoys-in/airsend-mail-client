"use client";

import { RouteError } from "../../../../_components/common/route-states";

// A signed-in page that throws shows the error state (with a retry) inside the Tasks shell.
export default function SignedInError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteError error={error} reset={reset} />;
}
