import { ArrowLeft, Building2, Lock, RefreshCw, ServerCog, ShieldAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/app/v2/(version-2)/(home)/files/_components/ui/button";
import type { FilesAccessReason } from "@/app/v2/(version-2)/(home)/files/_lib/session";

type OrgAccessDeniedProps = {
	/** Why files can't be opened; picks the wording. Without it, `title` and `message` are shown as given. */
	reason?: FilesAccessReason;
	/** The backend's error code, shown under "Details". */
	code?: string;
	/** The signed-in address, when known. */
	email?: string;
	title?: string;
	message?: string;
	onRetry?: () => void;
};

type Copy = {
	icon: LucideIcon;
	title: string;
	message: (email?: string) => string;
	/** What the user can do about it. */
	steps: string[];
	/** Retrying can help (the cause may already be fixed, or be temporary). */
	retry: boolean;
};

const COPY: Record<FilesAccessReason, Copy> = {
	not_in_org: {
		icon: Building2,
		title: "Files is for organization accounts",
		message: email =>
			`${email ?? "This account"} isn't part of an organization yet. Files and shared storage belong to an organization, so they appear once your domain is added to one.`,
		steps: [
			"Ask your AirSend admin to add your domain to an organization in the admin panel.",
			"Already added? Changes can take up to a minute to reach Files. Try again.",
		],
		retry: true,
	},
	org_unconfirmed: {
		icon: ServerCog,
		title: "Files couldn't confirm your organization",
		message: () =>
			"You're signed in, but the files service didn't report which organization you belong to. This usually means it's being updated, not that your access changed.",
		steps: ["Try again in a few minutes.", "If it keeps happening, let your AirSend admin know and include the details below."],
		retry: true,
	},
	no_access: {
		icon: Lock,
		title: "You don't have access to Files",
		message: email => `Your organization hasn't turned on Files for ${email ?? "this account"}.`,
		steps: ["Ask an organization admin to give you Files access in the admin panel.", "Once it's on, try again."],
		retry: true,
	},
	denied: {
		icon: ShieldAlert,
		title: "Files are not available for this account",
		message: () => "The files service refused this request.",
		steps: ["Try again. If it keeps happening, let your AirSend admin know and include the details below."],
		retry: true,
	},
};

/**
 * Full-page state when files can't be opened: the account is outside an organization, has no files access, the service
 * didn't confirm the organization, or (with `title`/`message`) any other failure. It says why, what to do, and which account
 * is signed in, with the error code for support.
 */
export function OrgAccessDenied({ reason, code, email, title, message, onRetry }: OrgAccessDeniedProps) {
	const copy = reason ? COPY[reason] : undefined;
	const Icon = copy?.icon ?? ShieldAlert;
	const heading = title ?? copy?.title ?? COPY.denied.title;
	const body = message ?? copy?.message(email) ?? COPY.denied.message();
	const steps = copy?.steps ?? [];
	const canRetry = !!onRetry && (copy?.retry ?? true);

	return (
		<div role="alert" className="flex h-full min-h-[60vh] w-full items-center justify-center p-6">
			<div className="bg-card text-card-foreground w-full max-w-md rounded-2xl border p-8 shadow-sm">
				<div className="flex flex-col items-center gap-4 text-center">
					<div className="bg-muted rounded-full p-3.5">
						<Icon className="text-muted-foreground h-7 w-7" aria-hidden="true" />
					</div>
					<div className="space-y-2">
						<h2 className="text-lg font-semibold tracking-tight">{heading}</h2>
						<p className="text-muted-foreground text-sm leading-relaxed">{body}</p>
					</div>
				</div>

				{steps.length > 0 && (
					<ul className="bg-muted/40 mt-6 space-y-2 rounded-xl p-4 text-left text-sm">
						{steps.map(step => (
							<li key={step} className="text-muted-foreground flex gap-2">
								<span className="bg-muted-foreground/60 mt-2 h-1 w-1 shrink-0 rounded-full" aria-hidden="true" />
								<span>{step}</span>
							</li>
						))}
					</ul>
				)}

				{email && (
					<p className="text-muted-foreground mt-4 text-center text-xs">
						Signed in as <span className="text-foreground font-medium">{email}</span>
					</p>
				)}

				<div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
					<Button asChild variant={canRetry ? "outline" : "default"}>
						<Link href="/v2/u/mail">
							<ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
							Back to mail
						</Link>
					</Button>
					{canRetry && (
						<Button onClick={onRetry}>
							<RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
							Try again
						</Button>
					)}
				</div>

				{code && (
					<details className="text-muted-foreground mt-5 text-center text-xs">
						<summary className="hover:text-foreground cursor-pointer select-none">Details</summary>
						<p className="mt-2 font-mono">Error code: {code}</p>
					</details>
				)}
			</div>
		</div>
	);
}
