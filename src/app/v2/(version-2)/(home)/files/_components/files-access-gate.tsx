"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { FilesForbiddenError, useSession } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import { OrgAccessDenied } from "@/app/v2/(version-2)/(home)/files/_components/org-access-denied";
import { ServiceUnavailable } from "@/app/v2/(version-2)/(home)/files/_components/service-unavailable";
import { isServiceUnavailable } from "@/app/v2/(version-2)/(home)/files/_lib/service-unavailable";
import { setFilesSidebarReady } from "@/app/v2/(version-2)/(home)/files/_lib/sidebar-slot";
import { FilesSpinner } from "@/app/v2/(version-2)/(home)/files/_components/files-spinner";

/**
 * Every Files page needs the files backend's session (GET /api/auth/get-session, answered from the AirSend access_token
 * cookie) and an organization. It is fetched once for the page load (useSession) and shared by every page: moving between
 * pages, folders and views never asks again. Until it answers, a spinner; then the page, or why files can't be opened.
 */
const noSubscription = () => () => undefined;

export function FilesAccessGate({ children }: { children: ReactNode }) {
	// Rendered on the server and on the first client pass as the spinner, so the page never differs from the server's HTML.
	const mounted = useSyncExternalStore(noSubscription, () => true, () => false);

	const { data: session, error, isPending, refetch } = useSession();
	const settled = mounted && !isPending;
	const signedOut = settled && !error && !session;

	// No Files sign-in here: AirSend owns identity, so send the user to AirSend's own login.
	useEffect(() => {
		if (signedOut) window.location.assign(`/v2?redirect=${encodeURIComponent(window.location.pathname)}`);
	}, [signedOut]);

	// Tell the AirSend sidebar panel the access check is done, so its skeleton can go away (an empty panel afterwards means
	// "this page has no sidebar", e.g. an access screen).
	useEffect(() => setFilesSidebarReady(settled), [settled]);
	useEffect(() => () => setFilesSidebarReady(false), []);

	const retry = () => void refetch();

	if (!settled) return <FilesSpinner />;
	// A refusal wins over an earlier answer: access was taken away.
	if (error instanceof FilesForbiddenError) {
		return <OrgAccessDenied reason={error.reason} code={error.code} email={error.email} onRetry={retry} />;
	}
	if (!session) {
		if (!error) return <FilesSpinner />;
		if (isServiceUnavailable(error)) return <ServiceUnavailable onRetry={retry} />;
		return (
			<OrgAccessDenied
				title="Couldn't open files"
				message={error.message || "The files service could not be reached."}
				onRetry={retry}
			/>
		);
	}
	// Storage belongs to an organization: an account outside one has no files. A session with no `organization` field at
	// all means the files service didn't report one (an older deployment), which is a different problem from "not in one".
	if (!session.organization) {
		const reported = "organization" in session;
		return (
			<OrgAccessDenied
				reason={reported ? "not_in_org" : "org_unconfirmed"}
				code={reported ? "organization_required" : "organization_not_reported"}
				email={session.user.email}
				onRetry={retry}
			/>
		);
	}
	return <>{children}</>;
}
