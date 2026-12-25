/** The files backend, from the runtime config the root layout injects (server env `FILES_API_URL`). */
export function filesServiceUrl(): string {
  const runtime =
    typeof window !== "undefined"
      ? (window as { __RUNTIME_CONFIG__?: Record<string, string> }).__RUNTIME_CONFIG__?.FILES_API_URL
      : undefined;
  return (runtime || process.env.FILES_API_URL || "http://localhost:1284").trim().replace(/\/+$/, "");
}
