import type { AccessBlock } from "./access-block";
import type { SessionOutcome } from "./stored-scope";

export type AccessRecheckDeps = {
  setBlock: (block: AccessBlock) => void;
  /** Asks the Tasks backend for the session again (no cookie cache). */
  verifySession: () => Promise<SessionOutcome>;
  /** Waits for the AirSend profile refresh the same event started; false when it no longer grants Tasks. */
  profileAllowsTasks: () => Promise<boolean | null>;
  /** Re-reads the workspace list, the user's role and capabilities, ignoring their stale time. */
  refreshRole: () => Promise<void>;
  /** Refetches every query on screen. */
  refreshRows: () => void;
  /** Forgets the stored identity and the stored Tasks data of this account. */
  dropStoredData: () => Promise<void>;
  /** The session is gone: hand over to the sign-in flow (the signed-in pages leave the screen). */
  onUnauthorized: () => void;
};

export type AccessRecheckResult = "open" | "denied" | "unauthorized";

/**
 * `@@AUTHZ_UPDATED` (a role or the app access changed): hide the pages at once, verify again, then either show them
 * with fresh rows or show the access screen and drop what is stored. Nothing stored stays visible while checking.
 */
export async function recheckAccess(deps: AccessRecheckDeps): Promise<AccessRecheckResult> {
  deps.setBlock("checking");

  let outcome: SessionOutcome;
  try {
    outcome = await deps.verifySession();
  } catch {
    outcome = { kind: "unreachable" };
  }

  if (outcome.kind === "forbidden") {
    deps.setBlock("denied");
    await deps.dropStoredData().catch(() => undefined);
    return "denied";
  }
  if (outcome.kind === "unauthorized") {
    // Same tick: the layout swaps to the sign-in flow as the overlay goes, so the stored pages never show again.
    deps.onUnauthorized();
    deps.setBlock("open");
    return "unauthorized";
  }

  let allowed: boolean | null = null;
  try {
    allowed = await deps.profileAllowsTasks();
  } catch {
    allowed = null;
  }
  if (allowed === false) {
    deps.setBlock("denied");
    await deps.dropStoredData().catch(() => undefined);
    return "denied";
  }

  await deps.refreshRole().catch(() => undefined);
  deps.setBlock("open");
  deps.refreshRows();
  return "open";
}
