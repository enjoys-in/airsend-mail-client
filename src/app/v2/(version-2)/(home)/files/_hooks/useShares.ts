import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { toast } from "sonner";
import { usePersistedQuery } from "@/app/v2/(version-2)/(home)/files/_lib/files-list-cache";
import { openDirectDownload, readDirectAnswer } from "@/lib/upload/direct-download";

// Sharing a file of the open storage account: public links and sharing with people (files server /api/shares).

export interface ShareLink {
	id: string;
	token: string;
	fileId: string;
	name: string;
	createdBy: string;
	createdAt: string;
	expiresAt: string | null;
	downloadCount: number;
	/** Absolute public link (a file's download, a folder's listing). */
	url: string;
	/** A newer service: what is shared, and whether the link asks for a password. */
	type?: "file" | "folder";
	passwordProtected?: boolean;
}

export interface ShareUser {
	id: string;
	kind: "drive" | "workspace";
	fileId: string;
	name: string;
	mimeType: string;
	size: number;
	sharedBy: string;
	sharedWith: string;
	createdAt: string;
	/** A newer service: Viewer or Editor (recorded and shown; org members reach the storage anyway). */
	role?: ShareRole;
	type?: "file" | "folder";
}

export type ShareRole = "viewer" | "editor";

/** GET /api/shares/access (a newer service): who can open an item. */
export interface ShareAccess {
	general: "anyone_with_link" | "organization";
	organization?: { id: string; name: string };
	links: ShareLink[];
	people: ShareUser[];
}

export type SharedWithMe = ShareUser & { providerId?: string; accountId?: string };

type Client = any; // the RPC client is untyped (see _utils/client.ts)

/** Runs a request and returns its JSON, or throws the server's own message. */
async function call<T>(clientPromise: Promise<Client>, run: (client: Client) => Promise<Response>): Promise<T> {
	const res = await run(await clientPromise);
	if (!res.ok) {
		const body = (await res.json().catch(() => null)) as { message?: string } | null;
		throw new Error(body?.message || `Request failed (${res.status})`);
	}
	return (res.status === 204 ? null : await res.json()) as T;
}

/** The share API's address of a file in the open storage account. */
function useTarget(fileId: string) {
	const { clientPromise, providerId, accountId } = useAccountProvider();
	const target = { kind: "drive" as const, providerId: providerId ?? "", accountId: accountId ?? "", fileId };
	return { clientPromise, target, ready: !!providerId && !!accountId };
}

const fail = (err: unknown) => toast.error(err instanceof Error ? err.message : "Something went wrong");

export function useShareLinks(fileId: string, enabled: boolean) {
	const { clientPromise, target, ready } = useTarget(fileId);
	const key = ["shareLinks", target.accountId, fileId];
	const qc = useQueryClient();
	const refreshAccess = () => {
		void qc.invalidateQueries({ queryKey: ["shareAccess", target.accountId, fileId] });
		// The account's lists carry each item's `sharing` (the Shared mark, Shared by me).
		void qc.invalidateQueries({ queryKey: ["files", target.providerId, target.accountId] });
	};
	const list = useQuery({
		queryKey: key,
		queryFn: () => call<ShareLink[]>(clientPromise, c => c.api.shares.links.$get({ query: target })),
		enabled: enabled && ready,
	});
	const refresh = () => {
		void qc.invalidateQueries({ queryKey: key });
		refreshAccess();
	};
	const create = useMutation({
		/** Days until it expires (null: never), or (a newer service) an exact expiry and a password. */
		mutationFn: (options: number | null | { expiresInDays?: number | null; expiresAt?: string | null; password?: string | null }) =>
			call<ShareLink>(clientPromise, c =>
				c.api.shares.links.$post({
					json: { ...target, ...(options !== null && typeof options === "object" ? options : { expiresInDays: options }) },
				})
			),
		onSuccess: refresh,
		onError: fail,
	});
	const revoke = useMutation({
		mutationFn: (id: string) => call(clientPromise, c => c.api.shares.links[":id"].$delete({ param: { id } })),
		onSuccess: refresh,
		onError: fail,
	});
	return { list, create, revoke };
}

export function useSharePeople(fileId: string, enabled: boolean) {
	const { clientPromise, target, ready } = useTarget(fileId);
	const key = ["shareUsers", target.accountId, fileId];
	const qc = useQueryClient();
	const refreshAccess = () => {
		void qc.invalidateQueries({ queryKey: ["shareAccess", target.accountId, fileId] });
		// The account's lists carry each item's `sharing` (the Shared mark, Shared by me).
		void qc.invalidateQueries({ queryKey: ["files", target.providerId, target.accountId] });
	};
	const list = useQuery({
		queryKey: key,
		queryFn: () => call<ShareUser[]>(clientPromise, c => c.api.shares.users.$get({ query: target })),
		enabled: enabled && ready,
	});
	const refresh = () => {
		void qc.invalidateQueries({ queryKey: key });
		refreshAccess();
	};
	const share = useMutation({
		/** The emails, and (a newer service) the role they get. */
		mutationFn: (people: string[] | { emails: string[]; role?: ShareRole }) =>
			call<ShareUser[]>(clientPromise, c =>
				c.api.shares.users.$post({ json: { ...target, ...(Array.isArray(people) ? { emails: people } : people) } })
			),
		onSuccess: refresh,
		onError: fail,
	});
	const remove = useMutation({
		mutationFn: (id: string) => call(clientPromise, c => c.api.shares.users[":id"].$delete({ param: { id } })),
		onSuccess: refresh,
		onError: fail,
	});
	return { list, share, remove };
}

export function useSharedWithMe(enabled: boolean) {
	const { clientPromise } = useAccountProvider();
	// Names, sizes and who shared them; downloads always go through the API.
	usePersistedQuery(["sharedWithMe"], { ns: "files:shared-with-me" }, enabled);
	const list = useQuery({
		queryKey: ["sharedWithMe"],
		queryFn: () => call<SharedWithMe[]>(clientPromise, c => c.api.shares["with-me"].$get()),
		enabled,
	});
	const download = useMutation({
		mutationFn: async (item: SharedWithMe) => {
			const client: Client = await clientPromise;
			const get = async (asUrl: boolean) => {
				const res: Response = await client.api.shares["with-me"][":id"].download.$get({
					param: { id: item.id },
					...(asUrl ? { query: { as: "url" } } : {}),
				});
				if (!res.ok) throw new Error(res.status === 404 ? "This file is no longer shared" : "Download failed");
				return res;
			};
			// S3: straight from the bucket (a short-lived link, never stored); other storage streams through the service.
			const answer = await readDirectAnswer(await get(true));
			if (answer.kind === "direct") return openDirectDownload(answer.url);
			const res = answer.kind === "bytes" ? answer.response : await get(false);
			saveBlob(await res.blob(), item.name);
		},
		onError: fail,
	});
	return { list, download };
}

export function saveBlob(blob: Blob, name: string) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = name;
	document.body.appendChild(a);
	a.click();
	a.remove();
	URL.revokeObjectURL(url);
}

/** Not on this service (404): the share dialog falls back to the links and people lists. */
export class AccessUnsupported extends Error {}

/** Who can open an item: General access, the active links and the people. Null on an older service. */
export function useShareAccess(fileId: string, enabled: boolean) {
	const { clientPromise, target, ready } = useTarget(fileId);
	return useQuery({
		queryKey: ["shareAccess", target.accountId, fileId],
		queryFn: async () => {
			const client: Client = await clientPromise;
			const res: Response = await client.api.shares.access.$get({ query: target });
			if (res.status === 404 || res.status === 405) throw new AccessUnsupported();
			if (!res.ok) throw new Error(`Request failed (${res.status})`);
			return (await res.json()) as ShareAccess;
		},
		enabled: enabled && ready,
		retry: (count, error) => !(error instanceof AccessUnsupported) && count < 2,
	});
}

/** Changes a link: expiry and password (null removes it, left out keeps it). A newer service only. */
export function useUpdateShareLink(fileId: string) {
	const { clientPromise, target } = useTarget(fileId);
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({ id, ...json }: { id: string; expiresAt?: string | null; password?: string | null }) =>
			call<ShareLink>(clientPromise, c => c.api.shares.links[":id"].$patch({ param: { id }, json })),
		onSuccess: () => {
			void qc.invalidateQueries({ queryKey: ["shareLinks", target.accountId, fileId] });
			void qc.invalidateQueries({ queryKey: ["shareAccess", target.accountId, fileId] });
		},
		onError: fail,
	});
}

/** Changes a person's role. A newer service only. */
export function useUpdateShareRole(fileId: string) {
	const { clientPromise, target } = useTarget(fileId);
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({ id, role }: { id: string; role: ShareRole }) =>
			call<ShareUser>(clientPromise, c => c.api.shares.users[":id"].$patch({ param: { id }, json: { role } })),
		onSuccess: () => {
			void qc.invalidateQueries({ queryKey: ["shareUsers", target.accountId, fileId] });
			void qc.invalidateQueries({ queryKey: ["shareAccess", target.accountId, fileId] });
		},
		onError: fail,
	});
}
