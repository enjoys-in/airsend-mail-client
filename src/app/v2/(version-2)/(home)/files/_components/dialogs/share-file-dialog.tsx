import { FilesDialog, FilesDialogBody, FilesDialogContent, FilesDialogFooter, FilesDialogHeader } from "./files-dialog";
import {
	AccessUnsupported,
	useShareAccess,
	useShareLinks,
	useSharePeople,
	useUpdateShareLink,
	type ShareLink,
} from "@/app/v2/(version-2)/(home)/files/_hooks/useShares";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Copy, Globe, KeyRound, Link2, Lock, Share2, Trash2, UserPlus, X } from "lucide-react";
import { addDays, endOfDay, format } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface ShareFileDialogProps {
	isOpen: boolean;
	onClose: () => void;
	fileId: string;
	fileName: string;
	/** A folder: shared as a whole (a newer files service). */
	isFolder?: boolean;
}

const EXPIRY = [
	{ label: "Never expires", days: null },
	{ label: "1 day", days: 1 },
	{ label: "7 days", days: 7 },
	{ label: "30 days", days: 30 },
] as const;

const copy = (text: string) =>
	navigator.clipboard.writeText(text).then(
		() => toast.success("Link copied"),
		() => toast.error("Could not copy the link")
	);

/** The link to give out: the public page on a newer service (it shows the item, asks for a password), else the URL. */
export function publicLinkOf(link: ShareLink): string {
	if (link.type || link.passwordProtected !== undefined) return `${window.location.origin}/share/${encodeURIComponent(link.token)}`;
	return link.url;
}

const SELECT =
	"h-8 rounded-md border border-input bg-background px-2 text-xs ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Share, as in Google Drive: people with access (added by email, as viewers), then General access, Restricted or Anyone
 * with the link, with an optional expiry date and password. On an older files service a link has a lifetime in days and
 * no password, and people have no role.
 *
 * People are only ever Viewers: every member of the organization already opens and changes the files of its storage
 * (the files roles only decide who manages the storage), so an "Editor" share would grant nothing. A person added here
 * gets the item in Shared with me.
 */
export function ShareFileDialog({ isOpen, onClose, fileId, fileName, isFolder = false }: ShareFileDialogProps) {
	const access = useShareAccess(fileId, isOpen);
	const modern = !!access.data;
	const legacy = access.error instanceof AccessUnsupported;
	const { list: linkList } = useShareLinks(fileId, isOpen);
	const links = access.data?.links ?? linkList.data ?? [];

	return (
		<FilesDialog open={isOpen} onOpenChange={open => !open && onClose()}>
			<FilesDialogContent size="lg">
				<FilesDialogHeader
					icon={<Share2 />}
					title={`Share “${fileName}”`}
					description={isFolder ? "Everything in this folder is shared with it." : "Share it with people, or with anyone who has the link."}
				/>
				<FilesDialogBody className="space-y-5">
					{isFolder && legacy ? (
						<p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
							Sharing folders needs a newer files service. Files can be shared as before.
						</p>
					) : (
						<>
							<PeopleSection fileId={fileId} enabled={isOpen} roles={modern} orgName={access.data?.organization?.name} />
							<GeneralAccess fileId={fileId} enabled={isOpen} modern={modern} links={links} orgName={access.data?.organization?.name} />
						</>
					)}
				</FilesDialogBody>
				<FilesDialogFooter className="justify-between sm:justify-between">
					<Button
						variant="outline"
						disabled={links.length === 0}
						onClick={() => links[0] && void copy(publicLinkOf(links[0]))}
						title={links.length === 0 ? "Choose “Anyone with the link” first" : undefined}
					>
						<Copy /> Copy link
					</Button>
					<Button onClick={onClose}>Done</Button>
				</FilesDialogFooter>
			</FilesDialogContent>
		</FilesDialog>
	);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function PeopleSection({ fileId, enabled, roles, orgName }: { fileId: string; enabled: boolean; roles: boolean; orgName?: string }) {
	const { list, share, remove } = useSharePeople(fileId, enabled);
	const [text, setText] = useState("");
	const people = list.data ?? [];

	const submit = () => {
		const emails = text
			.split(/[\s,;]+/)
			.map(e => e.trim().toLowerCase())
			.filter(Boolean);
		const bad = emails.filter(e => !EMAIL.test(e));
		if (!emails.length) return;
		if (bad.length) return void toast.error(`Not an email: ${bad.join(", ")}`);
		share.mutate(roles ? { emails, role: "viewer" } : emails, {
			onSuccess: () => {
				setText("");
				toast.success("Shared");
			},
		});
	};

	return (
		<section aria-labelledby="share-people" className="space-y-2">
			<h3 id="share-people" className="text-sm font-medium">
				People with access
			</h3>
			<div className="flex gap-2">
				<Input
					placeholder="Add people by email (name@company.com, …)"
					value={text}
					onChange={e => setText(e.target.value)}
					onKeyDown={e => e.key === "Enter" && submit()}
					aria-label="Emails"
				/>
				<Button onClick={submit} disabled={share.isPending || !text.trim()}>
					<UserPlus /> Share
				</Button>
			</div>
			{roles && (
				<p className="text-xs text-muted-foreground">
					People you add can view and download it from Shared with me. Everyone in {orgName || "your organization"} can already open
					and change the files in this storage, so there is no separate Editor role.
				</p>
			)}
			{list.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
			{!list.isLoading && !people.length && <p className="text-sm text-muted-foreground">Not shared with anyone yet.</p>}
			<ul className="space-y-1">
				{people.map(p => (
					<li key={p.id} className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-1">
						<span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold uppercase text-primary">
							{p.sharedWith.slice(0, 1)}
						</span>
						<div className="min-w-0 flex-1">
							<p className="truncate text-sm">{p.sharedWith}</p>
							<p className="truncate text-xs text-muted-foreground">Shared by {p.sharedBy}</p>
						</div>
						{/* Older shares may say "editor": it never granted more, so it shows as what it is. */}
						{roles && p.role && <span className="shrink-0 px-2 text-xs text-muted-foreground">Viewer</span>}
						<Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={() => remove.mutate(p.id)} title="Stop sharing">
							<X />
							<span className="sr-only">Stop sharing with {p.sharedWith}</span>
						</Button>
					</li>
				))}
			</ul>
		</section>
	);
}

function GeneralAccess({
	fileId,
	enabled,
	modern,
	links,
	orgName,
}: {
	fileId: string;
	enabled: boolean;
	modern: boolean;
	links: ShareLink[];
	orgName?: string;
}) {
	const { create, revoke } = useShareLinks(fileId, enabled);
	const [days, setDays] = useState<number | null>(null);
	const anyone = links.length > 0;

	const setGeneral = (value: string) => {
		if (value === "anyone" && !anyone) {
			create.mutate(modern ? { expiresAt: null } : days, { onSuccess: link => void copy(publicLinkOf(link)) });
		}
		if (value === "restricted" && anyone) links.forEach(link => revoke.mutate(link.id));
	};

	return (
		<section aria-labelledby="share-general" className="space-y-2">
			<h3 id="share-general" className="text-sm font-medium">
				General access
			</h3>
			<div className="flex items-start gap-3 rounded-lg border border-border/60 p-3">
				<span
					className={cn(
						"flex size-9 shrink-0 items-center justify-center rounded-full",
						anyone ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-muted text-muted-foreground"
					)}
				>
					{anyone ? <Globe className="size-4" /> : <Lock className="size-4" />}
				</span>
				<div className="min-w-0 flex-1 space-y-1">
					<select
						aria-label="General access"
						className={cn(SELECT, "font-medium")}
						value={anyone ? "anyone" : "restricted"}
						disabled={create.isPending || revoke.isPending}
						onChange={e => setGeneral(e.target.value)}
					>
						<option value="restricted">Restricted</option>
						<option value="anyone">Anyone with the link</option>
					</select>
					<p className="text-xs text-muted-foreground">
						{anyone
							? "Anyone on the internet with the link can open it."
							: `Only the people added above${orgName ? ` and members of ${orgName}` : ""} can open it.`}
					</p>
					{!modern && !anyone && (
						<select aria-label="Link expiry" className={SELECT} value={days ?? ""} onChange={e => setDays(e.target.value ? Number(e.target.value) : null)}>
							{EXPIRY.map(o => (
								<option key={o.label} value={o.days ?? ""}>
									{o.label}
								</option>
							))}
						</select>
					)}
				</div>
			</div>
			<ul className="space-y-2">
				{links.map(link => (
					<LinkRow key={link.id} fileId={fileId} link={link} modern={modern} onRevoke={() => revoke.mutate(link.id)} />
				))}
			</ul>
		</section>
	);
}

/** One link: copy, its expiry date and password (a newer service), downloads, revoke. */
function LinkRow({ fileId, link, modern, onRevoke }: { fileId: string; link: ShareLink; modern: boolean; onRevoke: () => void }) {
	const update = useUpdateShareLink(fileId);
	const [password, setPassword] = useState("");
	const url = publicLinkOf(link);
	const today = format(new Date(), "yyyy-MM-dd");
	const lastDay = format(addDays(new Date(), 365), "yyyy-MM-dd");

	return (
		<li className="space-y-2 rounded-lg border border-border/60 bg-muted/30 p-2.5">
			<div className="flex items-center gap-2">
				<Link2 className="size-4 shrink-0 text-muted-foreground" />
				<p className="min-w-0 flex-1 truncate text-sm" title={url}>
					{url}
				</p>
				<Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={() => void copy(url)} title="Copy link">
					<Copy />
				</Button>
				<Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={onRevoke} title="Revoke link">
					<Trash2 />
				</Button>
			</div>
			<div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
				{modern ? (
					<label className="flex items-center gap-1.5">
						Expires
						<input
							type="date"
							min={today}
							max={lastDay}
							value={link.expiresAt ? format(new Date(link.expiresAt), "yyyy-MM-dd") : ""}
							onChange={e =>
								update.mutate({
									id: link.id,
									expiresAt: e.target.value ? endOfDay(new Date(`${e.target.value}T00:00:00`)).toISOString() : null,
								})
							}
							className={cn(SELECT, "h-7")}
						/>
						{link.expiresAt && (
							<button type="button" className="hover:text-foreground" onClick={() => update.mutate({ id: link.id, expiresAt: null })}>
								Never
							</button>
						)}
					</label>
				) : (
					<span>{link.expiresAt ? `Expires ${format(new Date(link.expiresAt), "MMM d, yyyy")}` : "Never expires"}</span>
				)}
				<span>
					{link.downloadCount} {link.downloadCount === 1 ? "download" : "downloads"}
				</span>
			</div>
			{modern && (
				<div className="flex flex-wrap items-center gap-2 text-xs">
					<KeyRound className="size-3.5 text-muted-foreground" />
					{link.passwordProtected && (
						<>
							<span className="text-muted-foreground">Password protected</span>
							<button
								type="button"
								className="font-medium hover:underline"
								onClick={() => update.mutate({ id: link.id, password: null }, { onSuccess: () => toast.success("Password removed") })}
							>
								Remove password
							</button>
						</>
					)}
					<Input
						type="password"
						autoComplete="new-password"
						placeholder={link.passwordProtected ? "New password" : "Add a password (optional)"}
						value={password}
						onChange={e => setPassword(e.target.value)}
						className="h-7 w-48 text-xs"
						aria-label="Link password"
					/>
					<Button
						size="sm"
						variant="outline"
						className="h-7 text-xs"
						disabled={password.length < 4 || update.isPending}
						title={password && password.length < 4 ? "At least 4 characters" : undefined}
						onClick={() =>
							update.mutate(
								{ id: link.id, password },
								{
									onSuccess: () => {
										setPassword("");
										toast.success("Password set");
									},
								}
							)
						}
					>
						Set
					</Button>
				</div>
			)}
		</li>
	);
}
