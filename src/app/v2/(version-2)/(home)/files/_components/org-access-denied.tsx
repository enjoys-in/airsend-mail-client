import { ArrowLeft, Building2, Lock, RefreshCw, ServerCog, ShieldAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { AirsendLogo } from "@/components/shared/airsend-logo";
import type { FilesAccessReason } from "../_lib/session";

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
	badge: string;
	iconTone: string;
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
		badge: "Organization required",
		iconTone:
			"border-violet-600/20 bg-violet-500/10 text-violet-700 dark:border-violet-400/25 dark:bg-violet-500/15 dark:text-violet-300",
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
		badge: "Service unavailable",
		iconTone:
			"border-amber-600/25 bg-amber-500/10 text-amber-800 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-300",
		title: "Files couldn't confirm your organization",
		message: () =>
			"You're signed in, but the files service didn't report which organization you belong to. This usually means it's being updated, not that your access changed.",
		steps: ["Try again in a few minutes.", "If it keeps happening, let your AirSend admin know and include the details below."],
		retry: true,
	},
	no_access: {
		icon: Lock,
		badge: "403 · Restricted",
		iconTone:
			"border-red-600/20 bg-red-500/10 text-red-700 dark:border-red-400/25 dark:bg-red-500/15 dark:text-red-300",
		title: "You don't have access to Files",
		message: email => `Your organization hasn't turned on Files for ${email ?? "this account"}.`,
		steps: ["Ask an organization admin to give you Files access in the admin panel.", "Once it's on, try again."],
		retry: true,
	},
	denied: {
		icon: ShieldAlert,
		badge: "403 · Refused",
		iconTone:
			"border-red-600/20 bg-red-500/10 text-red-700 dark:border-red-400/25 dark:bg-red-500/15 dark:text-red-300",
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
	const iconTone = copy?.iconTone ?? COPY.denied.iconTone;
	const badge = copy?.badge ?? "Files access";
	const heading = title ?? copy?.title ?? COPY.denied.title;
	const body = message ?? copy?.message(email) ?? COPY.denied.message();
	const steps = copy?.steps ?? [];
	const canRetry = !!onRetry && (copy?.retry ?? true);

	return (
		<div
			role="alert"
			className="relative isolate flex h-full min-h-[65vh] w-full items-center justify-center overflow-hidden bg-[#fafafa] p-4 text-[#0f0f10] dark:bg-[#09090d] dark:text-[#f5f4f6] sm:p-8"
		>
			{/* Subtle architectural grid & ambient radial glows */}
			<div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
				<div
					className="absolute inset-0 opacity-60 dark:opacity-40"
					style={{
						backgroundImage:
							"linear-gradient(to right, rgba(120,120,140,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(120,120,140,0.09) 1px, transparent 1px)",
						backgroundSize: "48px 48px",
						WebkitMaskImage:
							"radial-gradient(ellipse 75% 70% at 50% 45%, #000 25%, transparent 100%)",
						maskImage:
							"radial-gradient(ellipse 75% 70% at 50% 45%, #000 25%, transparent 100%)",
					}}
				/>
				<div
					className="absolute inset-0 opacity-70 dark:opacity-100"
					style={{
						backgroundImage:
							"radial-gradient(ellipse 46% 42% at 22% 24%, rgba(109,85,199,0.22), transparent 70%), radial-gradient(ellipse 42% 38% at 78% 22%, rgba(240,100,94,0.16), transparent 70%), radial-gradient(ellipse 46% 42% at 72% 80%, rgba(59,130,246,0.14), transparent 70%)",
					}}
				/>
			</div>

			<div className="w-full max-w-[490px] overflow-hidden rounded-3xl border border-black/[0.085] bg-white/[0.92] shadow-[0_2px_10px_rgba(15,15,16,0.04),0_28px_72px_-28px_rgba(15,15,16,0.18)] backdrop-blur-xl dark:border-white/[0.1] dark:bg-[#111117]/90 dark:shadow-[0_0_0_1px_rgba(255,255,255,0.04)_inset,0_32px_84px_-26px_rgba(0,0,0,0.9)]">
				{/* Slim Header */}
				<div className="flex items-center justify-between gap-3 border-b border-black/[0.07] px-6 py-4 dark:border-white/[0.08]">
					<AirsendLogo size="sm" />
					<span className="shrink-0 rounded-full border border-black/[0.085] bg-[#f4f2f4] px-2.5 py-0.5 text-xs font-medium text-[#5f5d60] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#a4a1ab]">
						{badge}
					</span>
				</div>

				{/* Main Message */}
				<div className="flex flex-col items-center gap-4 px-6 py-7 text-center sm:px-8">
					<div className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${iconTone}`}>
						<Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
					</div>
					<div className="space-y-2">
						<h2 className="text-[21px] font-semibold tracking-[-0.03em] text-[#0f0f10] dark:text-[#f5f4f6]">
							{heading}
						</h2>
						<p className="text-sm font-normal leading-relaxed text-[#5f5d60] dark:text-[#a4a1ab]">
							{body}
						</p>
					</div>

					{email && (
						<div className="inline-flex max-w-full items-center gap-2 rounded-full border border-black/[0.08] bg-[#f4f2f4] px-3 py-1 text-xs dark:border-white/[0.1] dark:bg-white/[0.045]">
							<span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
							<span className="shrink-0 text-[#76727a] dark:text-[#8c8894]">Signed in as</span>
							<span className="truncate font-medium text-[#0f0f10] dark:text-[#f5f4f6]">{email}</span>
						</div>
					)}
				</div>

				{/* Next Steps (hairline rows, no nested boxes) */}
				{steps.length > 0 && (
					<div className="border-t border-black/[0.07] px-6 py-4 dark:border-white/[0.08] sm:px-8">
						<div className="mb-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#76727a] dark:text-[#8c8894]">
							What you can do
						</div>
						<ul className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
							{steps.map((step, i) => (
								<li
									key={step}
									className="flex items-start gap-3 py-2.5 text-sm font-normal leading-relaxed text-[#3d3a40] first:pt-0 last:pb-0 dark:text-[#dad7df]"
								>
									<span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-black/[0.1] text-xs font-medium text-[#5f5d60] dark:border-white/[0.14] dark:text-[#a4a1ab]">
										{i + 1}
									</span>
									<span>{step}</span>
								</li>
							))}
						</ul>
					</div>
				)}

				{/* Action Footer */}
				<div className="space-y-3 border-t border-black/[0.07] bg-[#f4f2f4]/70 px-6 py-4 dark:border-white/[0.08] dark:bg-white/[0.025] sm:px-8">
					<div className={`grid gap-2.5 ${canRetry ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
						<Link
							href="/v2/u/mail"
							className={`inline-flex h-10 items-center justify-center gap-2 rounded-full text-sm font-medium transition-colors ${
								canRetry
									? "border border-black/[0.16] bg-transparent text-[#0f0f10] hover:bg-white dark:border-white/[0.2] dark:text-[#f5f4f6] dark:hover:bg-white/[0.06]"
									: "bg-[#0f0f10] text-white hover:opacity-90 dark:bg-[#f5f4f6] dark:text-[#0a0a0d]"
							}`}
						>
							<ArrowLeft className="h-4 w-4" aria-hidden="true" />
							Back to mail
						</Link>
						{canRetry && (
							<button
								type="button"
								onClick={onRetry}
								className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#0f0f10] text-sm font-medium text-white transition-opacity hover:opacity-90 dark:bg-[#f5f4f6] dark:text-[#0a0a0d]"
							>
								<RefreshCw className="h-4 w-4" aria-hidden="true" />
								Try again
							</button>
						)}
					</div>

					{code && (
						<details className="text-center text-xs text-[#76727a] dark:text-[#8c8894]">
							<summary className="cursor-pointer select-none hover:text-[#0f0f10] dark:hover:text-[#f5f4f6]">
								Details
							</summary>
							<p className="mt-1.5 font-mono text-[#3d3a40] dark:text-[#dad7df]">Error code: {code}</p>
						</details>
					)}
				</div>
			</div>
		</div>
	);
}
