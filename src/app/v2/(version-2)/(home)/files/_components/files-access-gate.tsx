"use client";

import { Fragment, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { SocketEventConstants } from "@/lib/sockets/socket-constants";
import { useSocketEvent } from "@/hooks/use-socket-event";
import {
	beginFilesVisit,
	FilesForbiddenError,
	forgetSessionRequest,
	onFilesScopeChange,
	restoreFilesIdentity,
	sameScope,
	SESSION_QUERY_KEY,
	setFilesAccessChecking,
	useFilesStart,
	useLiveSession,
} from "../_lib/session";
import { decideFilesAccess } from "../_lib/access-decision";
import { setFilesSidebarReady } from "../_lib/sidebar-slot";
import { OrgAccessDenied } from "./org-access-denied";
import { ServiceUnavailable } from "./service-unavailable";
import { FilesSpinner } from "./files-spinner";

/**
 * Every Files page needs the files backend's session (GET /api/auth/get-session, answered from the AirSend access_token
 * cookie) and an organization. Like Mail, Files opens at once from what this device stored for the account (the identity
 * and the lists, see stored-identity.ts) while the session is checked; the live answer then confirms it, or replaces the
 * pages at once: signed out goes to sign-in, a refusal (403, no organization) shows why and drops what was stored. When
 * AirSend reports a role or app-access change (@@AUTHZ_UPDATED), the pages are hidden until access is checked again.
 * With nothing stored (first visit), a spinner until the answer comes. Moving between pages never asks again.
 */
const noSubscription = () => () => undefined;

export function FilesAccessGate({ children }: { children: ReactNode }) {
	// Rendered on the server and on the first client pass as the spinner, so the page never differs from the server's HTML.
	const mounted = useSyncExternalStore(noSubscription, () => true, () => false);
	// Before anything reads the session: drop what an earlier visit in this tab left for another account.
	useState(beginFilesVisit);
	const queryClient = useQueryClient();
	const start = useFilesStart();
	const { data: session, error, isPending, refetch } = useLiveSession();

	useEffect(() => {
		void restoreFilesIdentity();
	}, []);

	// Another account or organization than the one shown (or access taken away): its lists leave memory before the pages
	// mount again under the new scope (keyed below). Runs inside the session answer, before it reaches the screens.
	useEffect(
		() =>
			onFilesScopeChange((prev, next) => {
				if (!prev || sameScope(prev, next)) return;
				queryClient.removeQueries({ predicate: query => query.queryKey[0] !== SESSION_QUERY_KEY[0] });
			}),
		[queryClient]
	);

	// Role or app access changed: hide the pages, ask for the session again (not a cached or running answer) and the
	// storage list, then show the pages with fresh rows, or why files can't be opened.
	const checkingRef = useRef(false);
	const recheck = useCallback(async () => {
		if (checkingRef.current) return;
		checkingRef.current = true;
		setFilesAccessChecking(true);
		try {
			forgetSessionRequest();
			await queryClient.refetchQueries({ queryKey: SESSION_QUERY_KEY }, { cancelRefetch: true }).catch(() => undefined);
			const state = queryClient.getQueryState(SESSION_QUERY_KEY);
			const live = state?.data as { organization?: unknown } | null | undefined;
			if (state?.status === "success" && live?.organization) {
				await queryClient.refetchQueries({ queryKey: ["accounts"] }, { cancelRefetch: true }).catch(() => undefined);
				void queryClient.invalidateQueries({
					predicate: query => query.queryKey[0] !== SESSION_QUERY_KEY[0] && query.queryKey[0] !== "accounts",
				});
			}
		} finally {
			checkingRef.current = false;
			setFilesAccessChecking(false);
		}
	}, [queryClient]);
	useSocketEvent(SocketEventConstants.AUTHZ_UPDATED, () => void recheck());

	const decision = decideFilesAccess({
		mounted,
		restored: start.restored,
		stored: !!start.stored,
		checking: start.checking,
		session,
		isPending,
		error,
	});

	// No Files sign-in here: AirSend owns identity, so send the user to AirSend's own login.
	const signedOut = decision.kind === "signed_out";
	useEffect(() => {
		if (signedOut) window.location.assign(`/v2?redirect=${encodeURIComponent(window.location.pathname)}`);
	}, [signedOut]);

	// Tell the AirSend sidebar panel when the access check is done, so its skeleton can go away (an empty panel afterwards
	// means "this page has no sidebar", e.g. an access screen).
	const settled = decision.kind !== "wait" && decision.kind !== "checking" && decision.kind !== "signed_out";
	useEffect(() => setFilesSidebarReady(settled), [settled]);
	useEffect(() => () => setFilesSidebarReady(false), []);

	const retry = () => void refetch();

	switch (decision.kind) {
		case "wait":
		case "signed_out":
			return <FilesSpinner />;
		case "checking":
			return (
				<div className="flex h-full w-full flex-col items-center justify-center gap-3" role="status" aria-live="polite">
					<Loader2 className="size-6 animate-spin text-muted-foreground" />
					<p className="text-sm text-muted-foreground">Checking your access…</p>
				</div>
			);
		case "forbidden": {
			const forbidden = error as FilesForbiddenError;
			return <OrgAccessDenied reason={forbidden.reason} code={forbidden.code} email={forbidden.email} onRetry={retry} />;
		}
		case "no_org":
			return (
				<OrgAccessDenied
					reason={decision.reported ? "not_in_org" : "org_unconfirmed"}
					code={decision.reported ? "organization_required" : "organization_not_reported"}
					email={session?.user.email}
					onRetry={retry}
				/>
			);
		case "unavailable":
			return <ServiceUnavailable onRetry={retry} />;
		case "failed":
			return (
				<OrgAccessDenied
					title="Couldn't open files"
					message={error?.message || "The files service could not be reached."}
					onRetry={retry}
				/>
			);
		case "open":
			// Mounted again under another account or organization, so nothing of the previous one stays on screen.
			return <Fragment key={start.scopeKey}>{children}</Fragment>;
	}
}
