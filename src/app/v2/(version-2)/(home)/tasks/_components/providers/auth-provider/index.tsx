import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  type PropsWithChildren,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { authClient } from "../../../_lib/auth-client";
import { descriptionSaveQueue } from "../../../_lib/description-save-queue";
import { forgetRestoredUsers } from "../../../_lib/query-persist";
import { decideStoredScope, type StoredTasksScope } from "../../../_lib/stored-scope";
import { dropStoredScope } from "../../../_lib/stored-scope-store";
import type { User } from "../../../_types/user";
import { BootFrame } from "../../common/boot-frame";
import { useStoredScope } from "../stored-scope";

const { useSession } = authClient;

export const AuthContext = createContext<{
  user: User | null | undefined;
  isLoading: boolean;
  /** `user` is the identity stored on the last visit; the session check has not answered yet. */
  provisional: boolean;
  refetchUser: () => Promise<void>;
}>({
  user: undefined,
  isLoading: true,
  provisional: false,
  refetchUser: async () => {},
});

// The stored identity as a user, until the session answers. Only id, name, email and locale are known: anything
// that depends on more (instance admin, sign-up date) waits for the session.
function provisionalUser(scope: StoredTasksScope): User {
  const epoch = new Date(0);
  return {
    id: scope.user.id,
    email: scope.user.email,
    name: scope.user.name,
    locale: scope.user.locale,
    emailVerified: false,
    image: null,
    createdAt: epoch,
    updatedAt: epoch,
  } as User;
}

function AuthProvider({ children }: PropsWithChildren) {
  const { data, isPending, refetch, error } = useSession();
  const { account, scope, forget } = useStoredScope();
  const queryClient = useQueryClient();
  // Only hold the tree back during the *first* session fetch. Better
  // Auth re-fetches the session on window focus; if we kept returning
  // nothing while those background fetches are pending we'd unmount the
  // entire route tree on every alt-tab, which tore down the Turnstile
  // iframe and forced a re-challenge.
  const previousOwner = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (isPending || error) return;
    const owner = data?.user.id ?? null;
    if (previousOwner.current !== owner) descriptionSaveQueue.clear();
    previousOwner.current = owner;
  }, [data?.user.id, isPending, error]);
  const hasLoadedOnce = useRef(false);
  if (!isPending) {
    hasLoadedOnce.current = true;
  }

  // Another Tasks user than the stored one (a different session on this AirSend account): nothing of the stored
  // user's may show. The tree stays down until their data is gone from memory and from the device.
  const verifiedId = !isPending ? data?.user.id : undefined;
  const switching =
    !!verifiedId &&
    decideStoredScope(scope, { kind: "verified", userId: verifiedId }) === "replace";
  useEffect(() => {
    if (!switching || !scope) return;
    queryClient.clear();
    forgetRestoredUsers();
    void dropStoredScope(account, scope.user.id);
    forget();
  }, [switching, scope, account, queryClient, forget]);

  const stored = useMemo(() => (scope ? provisionalUser(scope) : null), [scope]);
  const firstLoad = isPending && !hasLoadedOnce.current;

  if (switching || (firstLoad && !stored)) {
    return <BootFrame />;
  }

  return (
    <AuthContext.Provider
      value={{
        user: firstLoad ? stored : ((data?.user as User | null | undefined) ?? null),
        isLoading: isPending,
        provisional: firstLoad,
        refetchUser: async () => {
          await refetch({ query: { disableCookieCache: true } });
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export default AuthProvider;
