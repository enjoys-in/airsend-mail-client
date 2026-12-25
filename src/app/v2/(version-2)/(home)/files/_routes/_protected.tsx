import { createFileRoute, Outlet, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { FilesForbiddenError, loadSession, ORG_ONLY_MESSAGE } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import { OrgAccessDenied } from "@/app/v2/(version-2)/(home)/files/_components/org-access-denied";
import { ServiceUnavailable } from "@/app/v2/(version-2)/(home)/files/_components/service-unavailable";
import { isServiceUnavailable } from "@/app/v2/(version-2)/(home)/files/_lib/service-unavailable";
import { withFilesBasePath } from "@/app/v2/(version-2)/(home)/files/_lib/base-path";

export const Route = createFileRoute("/_protected")({
	beforeLoad: async ({ location }) => {
		// The backend answers from the AirSend access_token cookie. It throws FilesForbiddenError on 403 and an Error when
		// it cannot be reached; both are shown by the route's errorComponent. This runs on every navigation (and on hover
		// preloads): the page load's answer is reused, so a click never waits for get-session.
		const session = await loadSession();

		if (!session?.user) {
			// No Nimbus sign-in here: AirSend owns identity, so send the user to AirSend's own login.
			window.location.assign(`/v2?redirect=${encodeURIComponent(withFilesBasePath(location.pathname))}`);
			return new Promise<never>(() => {});
		}

		// Storage belongs to an organization: an account outside one has no files. A session with no `organization` field at
		// all means the files service didn't report one (an older deployment), which is a different problem from "not in one".
		if (!session.organization) {
			const reported = "organization" in session;
			throw new FilesForbiddenError(ORG_ONLY_MESSAGE, {
				reason: reported ? "not_in_org" : "org_unconfirmed",
				code: reported ? "organization_required" : "organization_not_reported",
				email: session.user.email,
			});
		}

		return { session };
	},
	component: ProtectedLayout,
	errorComponent: ProtectedError,
});

function ProtectedLayout() {
	return <Outlet />;
}

function ProtectedError({ error: thrown, reset }: ErrorComponentProps) {
	const error = thrown as Error;
	const router = useRouter();
	// The failure came from beforeLoad, so a retry has to run it again, not only clear the error boundary.
	const retry = () => {
		reset();
		void router.invalidate();
	};
	if (error instanceof FilesForbiddenError) {
		return <OrgAccessDenied reason={error.reason} code={error.code} email={error.email} onRetry={retry} />;
	}
	if (isServiceUnavailable(error)) return <ServiceUnavailable onRetry={retry} />;
	return <OrgAccessDenied title="Couldn't open files" message={error.message || "The files service could not be reached."} onRetry={retry} />;
}
