import { FilesForbiddenError, type Session } from "./session";
import { isServiceUnavailable } from "./service-unavailable";

/**
 * What the Files layout shows (FilesAccessGate), from the live session answer and what this device stored:
 *  - wait          nothing to show yet: the stored identity is being looked up, or nothing is stored (first visit) and
 *                  the files backend has not answered
 *  - open          the pages: the live answer allowed it, or the stored identity while the answer is on its way (or the
 *                  backend can't be reached: offline, the stored lists stay)
 *  - checking      access is being checked again after a role / app-access change: nothing stored is shown
 *  - signed_out    401: nothing is shown, the user is sent to sign in
 *  - forbidden     403: the access screen, never the stored lists
 *  - no_org        the session has no organization: the access screen
 *  - unavailable   the backend can't be reached and nothing is stored
 *  - failed        any other failure
 */
export type FilesAccessDecision =
	| { kind: "wait" }
	| { kind: "open" }
	| { kind: "checking" }
	| { kind: "signed_out" }
	| { kind: "forbidden" }
	| { kind: "no_org"; reported: boolean }
	| { kind: "unavailable" }
	| { kind: "failed" };

export interface FilesAccessInput {
	/** Past the first client render (the server and hydration render the spinner). */
	mounted: boolean;
	/** The stored identity has been looked up. */
	restored: boolean;
	/** An identity is stored for this account (and no live answer has replaced it yet). */
	stored: boolean;
	checking: boolean;
	/** The live answer (null: none yet, or signed out). */
	session: Session | null;
	isPending: boolean;
	error: Error | null;
}

export function decideFilesAccess(input: FilesAccessInput): FilesAccessDecision {
	const { mounted, restored, stored, checking, session, isPending, error } = input;
	if (!mounted) return { kind: "wait" };
	// A refusal wins over every earlier answer and over what is stored: access was taken away.
	if (error instanceof FilesForbiddenError) return { kind: "forbidden" };
	if (checking) return { kind: "checking" };
	if (session) {
		// Storage belongs to an organization: an account outside one has no files. A session with no `organization` field at
		// all means the files service didn't report one (an older deployment), a different problem from "not in one".
		if (!session.organization) return { kind: "no_org", reported: "organization" in session };
		return { kind: "open" };
	}
	if (!isPending && !error) return { kind: "signed_out" };
	if (!restored) return { kind: "wait" };
	if (isPending) return stored ? { kind: "open" } : { kind: "wait" };
	if (isServiceUnavailable(error)) return stored ? { kind: "open" } : { kind: "unavailable" };
	return { kind: "failed" };
}
