import { authClient } from "./auth-client";

type SessionData = NonNullable<
  Awaited<ReturnType<typeof authClient.getSession>>["data"]
>;

type SessionAtom = {
  data: SessionData | null;
  isPending: boolean;
  refetch: () => Promise<unknown>;
};

export function getSettledSession(): SessionData | null | undefined {
  const current = authClient.$store.atoms.session?.get() as
    | SessionAtom
    | undefined;
  if (!current || current.isPending) return undefined;
  return current.data;
}

// The session already loaded by the auth provider. Navigating doesn't fetch it again; an expired session surfaces as
// a 401 from the API, which re-opens it (`handleUnauthorized`).
export function getCachedSession(): SessionData | null {
  const current = authClient.$store.atoms.session?.get() as
    | SessionAtom
    | undefined;
  if (!current?.data || current.isPending) return null;
  return current.data;
}
