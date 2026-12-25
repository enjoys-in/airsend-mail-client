"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { makeZip } from "client-zip";
import {
	ChevronLeft,
	ChevronRight,
	Download,
	FileArchive,
	FileIcon,
	FileText,
	Folder,
	ImageIcon,
	Loader2,
	Lock,
	Music,
	Video,
	X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { fileGroupOf, extensionOf } from "@/app/v2/(version-2)/(home)/files/_lib/file-types";
import { CodeView } from "@/app/v2/(version-2)/(home)/files/_components/viewer/code-view";
import { nodesFromPaths, planZipEntries, zipFileName, type ZipNode } from "@/app/v2/(version-2)/(home)/files/_lib/zip/zip-plan";
import { drainZip, openZipSink } from "@/app/v2/(version-2)/(home)/files/_lib/zip/zip-sink";
import {
	listSharedFolder,
	readShare,
	shareFetch,
	ShareGone,
	SharePasswordError,
	shareTree,
	shareUrl,
	unlockShare,
	type PublicItem,
	type ShareMeta,
} from "./_lib/public-share";

// The public page of a share link (/share/<token>): no AirSend sign-in. A file is shown (images, video and audio
// stream with Range, PDFs in the browser's viewer, text and code) with Download; a folder is listed with its
// subfolders, each file opens in the same viewer, and the folder downloads as one ZIP made in the browser. A
// password-protected link asks for the password first. Nothing is stored on the device.

const formatSize = (bytes: number) => {
	if (!bytes) return "";
	const units = ["B", "KB", "MB", "GB", "TB"];
	const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
	return `${(bytes / 1024 ** i).toFixed(i ? 1 : 0)} ${units[i]}`;
};

const asFile = (item: PublicItem) => ({ name: item.name, mimeType: item.mimeType ?? "", type: item.type });

function ItemIcon({ item, className }: { item: PublicItem; className?: string }) {
	const group = fileGroupOf(asFile(item));
	const Icon =
		group === "folder"
			? Folder
			: group === "image"
				? ImageIcon
				: group === "video"
					? Video
					: group === "audio"
						? Music
						: group === "archive"
							? FileArchive
							: group === "document" || group === "pdf"
								? FileText
								: FileIcon;
	return <Icon className={cn("size-5 shrink-0", group === "folder" ? "text-blue-500" : "text-muted-foreground", className)} />;
}

export default function PublicSharePage() {
	const params = useParams<{ token: string }>();
	const token = decodeURIComponent(params.token ?? "");
	const [access, setAccess] = useState<string | null>(null);
	const [meta, setMeta] = useState<ShareMeta | null>(null);
	const [error, setError] = useState<string | null>(null);

	const load = useCallback(
		(withAccess: string | null) =>
			readShare(token, withAccess).then(setMeta, (e: unknown) =>
				e instanceof SharePasswordError ? setMeta({ locked: true, passwordRequired: true, expiresAt: null }) : setError(e instanceof Error ? e.message : String(e))
			),
		[token]
	);
	useEffect(() => {
		void load(null);
	}, [load]);

	return (
		<main className="flex min-h-svh flex-col bg-background text-foreground">
			<header className="flex h-14 shrink-0 items-center gap-2 border-b border-border/60 px-4">
				<span className="text-sm font-semibold">AirSend</span>
				<span className="text-sm text-muted-foreground">· Shared with you</span>
			</header>
			<div className="flex min-h-0 flex-1 flex-col">
				{error ? (
					<Centered>
						<p className="max-w-sm text-center text-sm text-muted-foreground">{error}</p>
					</Centered>
				) : !meta ? (
					<Centered>
						<Loader2 className="size-6 animate-spin text-muted-foreground" />
					</Centered>
				) : meta.locked ? (
					<PasswordForm
						token={token}
						onUnlocked={accessToken => {
							setAccess(accessToken);
							void load(accessToken);
						}}
					/>
				) : meta.type === "folder" ? (
					<SharedFolder token={token} access={access} rootName={meta.name} expiresAt={meta.expiresAt} />
				) : (
					<SharedFile token={token} access={access} meta={meta} />
				)}
			</div>
		</main>
	);
}

function Centered({ children }: { children: React.ReactNode }) {
	return <div className="flex flex-1 items-center justify-center p-6">{children}</div>;
}

function PasswordForm({ token, onUnlocked }: { token: string; onUnlocked: (access: string) => void }) {
	const [password, setPassword] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const submit = async (e: FormEvent) => {
		e.preventDefault();
		setBusy(true);
		setError(null);
		try {
			onUnlocked(await unlockShare(token, password));
			setPassword("");
		} catch (err) {
			setError(err instanceof Error ? err.message : "The link couldn't be unlocked");
		} finally {
			setBusy(false);
		}
	};
	return (
		<Centered>
			<form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
				<span className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted">
					<Lock className="size-5 text-muted-foreground" />
				</span>
				<div>
					<h1 className="text-lg font-semibold">This link is protected</h1>
					<p className="text-sm text-muted-foreground">Enter the password you were given.</p>
				</div>
				<Input
					type="password"
					autoComplete="current-password"
					value={password}
					onChange={e => setPassword(e.target.value)}
					aria-label="Password"
					placeholder="Password"
					autoFocus
				/>
				{error && (
					<p role="alert" className="text-sm text-destructive">
						{error}
					</p>
				)}
				<Button type="submit" className="w-full" disabled={busy || !password}>
					{busy ? <Loader2 className="animate-spin" /> : null}
					Open
				</Button>
			</form>
		</Centered>
	);
}

/** One file of the share, previewed by kind. `fileId`: a file inside a shared folder. */
function Preview({ token, access, item, fileId }: { token: string; access: string | null; item: PublicItem; fileId?: string }) {
	const group = fileGroupOf(asFile(item));
	const src = shareUrl(token, "/download", { fileId, inline: "1" }, access);
	const textLike = group === "document" && (item.mimeType?.startsWith("text/") || ["txt", "md", "csv", "json", "log", "xml", "yaml", "yml"].includes(extensionOf(item.name)));
	const [text, setText] = useState<{ text: string; truncated: boolean } | null>(null);

	useEffect(() => {
		if (!textLike) return;
		let live = true;
		const limit = 2 * 1024 * 1024;
		shareFetch(token, `/download?${new URLSearchParams({ ...(fileId ? { fileId } : {}) })}`, access, {
			headers: { Range: `bytes=0-${limit - 1}` },
		})
			.then(res => (res.ok ? res.text() : Promise.reject(new Error(String(res.status)))))
			.then(t => live && setText({ text: t, truncated: item.size > limit }))
			.catch(() => live && setText({ text: "This file couldn't be shown.", truncated: false }));
		return () => {
			live = false;
		};
	}, [textLike, token, fileId, access, item.size]);

	if (group === "image") {
		// eslint-disable-next-line @next/next/no-img-element -- the share's own file
		return <img src={src} alt={item.name} className="max-h-full max-w-full object-contain" />;
	}
	if (group === "video") return <video src={src} controls playsInline className="max-h-full max-w-full" />;
	if (group === "audio") return <audio src={src} controls className="w-full max-w-md" />;
	if (group === "pdf") return <iframe src={src} title={item.name} className="size-full border-0 bg-white" />;
	if (textLike) {
		return text ? <CodeView name={item.name} text={text.text} truncated={text.truncated} /> : <Loader2 className="size-6 animate-spin text-muted-foreground" />;
	}
	return (
		<div className="flex flex-col items-center gap-3 text-center">
			<ItemIcon item={item} className="size-12" />
			<p className="text-sm text-muted-foreground">There&apos;s no preview for this kind of file.</p>
		</div>
	);
}

function DownloadLink({ token, access, fileId, name }: { token: string; access: string | null; fileId?: string; name: string }) {
	return (
		<Button asChild>
			<a href={shareUrl(token, "/download", { fileId }, access)} download={name} rel="noopener">
				<Download /> Download
			</a>
		</Button>
	);
}

function SharedFile({ token, access, meta }: { token: string; access: string | null; meta: Extract<ShareMeta, { locked: false }> }) {
	const item: PublicItem = { id: "", name: meta.name, type: "file", mimeType: meta.mimeType, size: meta.size };
	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<div className="flex items-center gap-3 border-b border-border/60 px-4 py-3">
				<ItemIcon item={item} />
				<div className="min-w-0 flex-1">
					<h1 className="truncate text-sm font-medium">{meta.name}</h1>
					<p className="text-xs text-muted-foreground">
						{formatSize(meta.size)}
						{meta.expiresAt ? ` · link expires ${new Date(meta.expiresAt).toLocaleDateString()}` : ""}
					</p>
				</div>
				<DownloadLink token={token} access={access} name={meta.name} />
			</div>
			<div className="flex min-h-[60vh] flex-1 items-center justify-center p-4">
				<Preview token={token} access={access} item={item} />
			</div>
		</div>
	);
}

function SharedFolder({ token, access, rootName, expiresAt }: { token: string; access: string | null; rootName: string; expiresAt: string | null }) {
	const [trail, setTrail] = useState<{ id?: string; name: string }[]>([{ name: rootName }]);
	const here = trail[trail.length - 1];
	const [listed, setListed] = useState<{ key: string; items: PublicItem[] } | null>(null);
	const items = listed?.key === (here.id ?? "") ? listed.items : null;
	const [error, setError] = useState<string | null>(null);
	const [open, setOpen] = useState<number | null>(null);
	const [zip, setZip] = useState<{ done: number; total: number; controller: AbortController } | null>(null);

	useEffect(() => {
		let live = true;
		listSharedFolder(token, here.id, access).then(
			page => live && setListed({ key: here.id ?? "", items: page.items }),
			(e: unknown) => live && setError(e instanceof ShareGone ? e.message : "This folder couldn't be listed.")
		);
		return () => {
			live = false;
		};
	}, [token, access, here.id]);

	const files = useMemo(() => (items ?? []).filter(i => i.type !== "folder"), [items]);
	const sorted = useMemo(
		() => [...(items ?? [])].sort((a, b) => Number(b.type === "folder") - Number(a.type === "folder") || a.name.localeCompare(b.name)),
		[items]
	);
	const current = open !== null ? files[open] : null;

	const downloadZip = async () => {
		const name = zipFileName([{ name: here.name }], here.name);
		const sink = await openZipSink(name);
		if (!sink) return;
		const controller = new AbortController();
		try {
			const tree = await shareTree(token, here.id, access, controller.signal);
			const children = nodesFromPaths<PublicItem | null>(
				tree.items.map(t => ({ path: t.path, folder: t.item.type === "folder", ref: t.item })),
				null
			);
			const entries = planZipEntries<PublicItem | null>([{ name: here.name, folder: true, ref: null, children } as ZipNode<PublicItem | null>]);
			const total = entries.filter(e => !e.folder).length;
			setZip({ done: 0, total, controller });
			let done = 0;
			async function* inputs() {
				for (const entry of entries) {
					const lastModified = entry.ref?.modifiedTime ? new Date(entry.ref.modifiedTime) : new Date();
					if (entry.folder) {
						yield { name: entry.name, lastModified };
						continue;
					}
					const res = await shareFetch(token, `/download?fileId=${encodeURIComponent(entry.ref!.id)}`, access, { signal: controller.signal });
					if (!res.ok || !res.body) throw new Error(`"${entry.ref!.name}" couldn't be downloaded`);
					yield { name: entry.name, lastModified, input: res.body };
					done++;
					setZip(z => z && { ...z, done });
				}
			}
			const blob = await drainZip(makeZip(inputs()), sink, controller.signal);
			if (blob) {
				const url = URL.createObjectURL(blob);
				const a = document.createElement("a");
				a.href = url;
				a.download = name;
				document.body.appendChild(a);
				a.click();
				a.remove();
				URL.revokeObjectURL(url);
			}
			if (tree.truncated) setError("The ZIP is partial: the folder is too large to download whole.");
		} catch (e) {
			if (sink.kind === "disk" && !controller.signal.aborted) void sink.writable.abort().catch(() => {});
			if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "The ZIP couldn't be made");
		} finally {
			setZip(null);
		}
	};

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<div className="flex flex-wrap items-center gap-2 border-b border-border/60 px-4 py-3">
				<nav aria-label="Folder path" className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5 text-sm">
					{trail.map((crumb, i) => (
						<span key={`${crumb.id ?? "root"}-${i}`} className="flex items-center gap-0.5">
							{i > 0 && <ChevronRight className="size-3.5 text-muted-foreground" />}
							<button
								type="button"
								disabled={i === trail.length - 1}
								onClick={() => setTrail(trail.slice(0, i + 1))}
								className={cn("rounded px-1 py-0.5", i === trail.length - 1 ? "font-semibold" : "text-muted-foreground hover:text-foreground")}
							>
								{crumb.name}
							</button>
						</span>
					))}
				</nav>
				{expiresAt && <span className="text-xs text-muted-foreground">Link expires {new Date(expiresAt).toLocaleDateString()}</span>}
				{zip ? (
					<Button variant="outline" onClick={() => zip.controller.abort()}>
						<Loader2 className="animate-spin" /> {zip.done} of {zip.total} · Cancel
					</Button>
				) : (
					<Button onClick={() => void downloadZip()} disabled={!items || items.length === 0}>
						<FileArchive /> Download as ZIP
					</Button>
				)}
			</div>
			{error && (
				<p role="alert" className="border-b border-border/60 bg-amber-500/10 px-4 py-2 text-sm text-amber-700 dark:text-amber-400">
					{error}
				</p>
			)}
			{!items ? (
				<Centered>
					<Loader2 className="size-6 animate-spin text-muted-foreground" />
				</Centered>
			) : sorted.length === 0 ? (
				<Centered>
					<p className="text-sm text-muted-foreground">This folder is empty.</p>
				</Centered>
			) : (
				<ul className="flex-1 overflow-auto">
					{sorted.map(item => (
						<li key={item.id}>
							<button
								type="button"
								onClick={() =>
									item.type === "folder" ? setTrail([...trail, { id: item.id, name: item.name }]) : setOpen(files.findIndex(f => f.id === item.id))
								}
								className="flex h-12 w-full items-center gap-3 border-b border-border/40 px-4 text-left transition-colors hover:bg-accent/50"
							>
								<Thumb token={token} access={access} item={item} />
								<span className="min-w-0 flex-1 truncate text-sm">{item.name}</span>
								<span className="hidden shrink-0 text-xs text-muted-foreground sm:block">
									{item.modifiedTime ? new Date(item.modifiedTime).toLocaleDateString() : ""}
								</span>
								<span className="w-16 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
									{item.type === "folder" ? "" : formatSize(item.size)}
								</span>
							</button>
						</li>
					))}
				</ul>
			)}
			{current && (
				<div className="fixed inset-0 z-50 flex flex-col bg-black/90 text-white" role="dialog" aria-modal="true" aria-label={current.name}>
					<KeyNav onLeft={() => open! > 0 && setOpen(open! - 1)} onRight={() => open! < files.length - 1 && setOpen(open! + 1)} onEscape={() => setOpen(null)} />
					<div className="flex h-14 shrink-0 items-center gap-2 px-3">
						<Button variant="ghost" size="icon" className="text-white hover:bg-white/15 hover:text-white" onClick={() => setOpen(null)}>
							<X />
							<span className="sr-only">Close</span>
						</Button>
						<p className="min-w-0 flex-1 truncate text-sm font-medium">{current.name}</p>
						<DownloadLink token={token} access={access} fileId={current.id} name={current.name} />
					</div>
					<div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
						<Preview key={current.id} token={token} access={access} item={current} fileId={current.id} />
						{open! > 0 && (
							<button type="button" aria-label="Previous file" onClick={() => setOpen(open! - 1)} className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2.5">
								<ChevronLeft className="size-6" />
							</button>
						)}
						{open! < files.length - 1 && (
							<button type="button" aria-label="Next file" onClick={() => setOpen(open! + 1)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2.5">
								<ChevronRight className="size-6" />
							</button>
						)}
					</div>
				</div>
			)}
		</div>
	);
}

function KeyNav({ onLeft, onRight, onEscape }: { onLeft: () => void; onRight: () => void; onEscape: () => void }) {
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "ArrowLeft") onLeft();
			if (e.key === "ArrowRight") onRight();
			if (e.key === "Escape") onEscape();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onLeft, onRight, onEscape]);
	return null;
}

/** A thumbnail from the share (its own endpoint), or the type icon. */
function Thumb({ token, access, item }: { token: string; access: string | null; item: PublicItem }) {
	const [failed, setFailed] = useState(false);
	const group = fileGroupOf(asFile(item));
	if (failed || (group !== "image" && group !== "video" && group !== "pdf")) return <ItemIcon item={item} />;
	return (
		// eslint-disable-next-line @next/next/no-img-element -- the share's own thumbnail
		<img
			src={shareUrl(token, "/thumbnail", { fileId: item.id, size: "64" }, access)}
			alt=""
			loading="lazy"
			className="size-8 shrink-0 rounded object-cover"
			onError={() => setFailed(true)}
		/>
	);
}
