import { useCallback, useRef } from "react";
import { toast } from "sonner";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { filesApi } from "@/app/v2/(version-2)/(home)/files/_lib/drive-walk";
import { filesServiceUrl } from "@/lib/upload/queue/config";
import { xhrTransport } from "@/lib/upload/queue/transport";
import { announceThumbnail, makeThumbnail, uploadS3Thumbnail } from "@/lib/upload/queue/thumbnail-maker";
import { S3_THUMB, thumbKind, thumbWorthIt } from "@/lib/upload/queue/thumbnail-plan";

// "Generate missing thumbnails" (S3): the images and videos of a folder that have no thumbnail yet, from
// GET /api/files/thumbnail/missing, each drawn in the browser from its presigned inline link (an image is fetched, a
// video loads one frame through Range) and PUT to the bucket like an upload's thumbnail. Two at a time, stoppable from
// the toast. A file whose link the browser may not read (the bucket's CORS) is skipped. Links are used at once, never kept.

interface MissingItem {
	id: string;
	name: string;
	mimeType?: string | null;
	size?: number;
}

const PARALLEL = 2;

export function useMissingThumbnails() {
	const { clientPromise, providerId, accountId } = useAccountProvider();
	const running = useRef<AbortController | null>(null);

	const run = useCallback(
		async (folderId: string) => {
			if (providerId !== "s3" || !accountId || running.current) return;
			const controller = new AbortController();
			running.current = controller;
			const { signal } = controller;
			const toastId = toast.loading("Looking for images and videos without thumbnails…");
			try {
				const api = await filesApi(clientPromise);
				const res: Response = await api.thumbnail.missing.$get({ query: { folderId } }, { init: { signal } });
				if (res.status === 404 || res.status === 405 || res.status === 501) {
					toast.info("This storage service can't make missing thumbnails yet.", { id: toastId });
					return;
				}
				if (!res.ok) throw new Error(`The folder couldn't be checked (${res.status})`);
				const body = (await res.json()) as { items?: MissingItem[]; truncated?: boolean };
				const items = (body.items ?? []).filter(i => thumbWorthIt(thumbKind(i.mimeType, i.name), Number(i.size) || 0));
				if (items.length === 0) {
					toast.success("Every image and video here has a thumbnail.", { id: toastId });
					return;
				}

				let made = 0;
				let failed = 0;
				let next = 0;
				const progress = () =>
					toast.loading(`Making thumbnails… ${made + failed} of ${items.length}`, {
						id: toastId,
						action: { label: "Stop", onClick: () => controller.abort() },
					});
				progress();
				const one = async (item: MissingItem) => {
					const kind = thumbKind(item.mimeType, item.name)!;
					const link: Response = await api.download.$get({ query: { fileId: item.id, as: "url", inline: "1" } }, { init: { signal } });
					const answer = link.ok ? ((await link.json().catch(() => null)) as { url?: string | null } | null) : null;
					if (!answer?.url) return false;
					const blob = await makeThumbnail(answer.url, kind, S3_THUMB, signal);
					if (!blob || signal.aborted) return false;
					const outcome = await uploadS3Thumbnail({
						transport: xhrTransport,
						baseUrl: filesServiceUrl(),
						providerId,
						accountId,
						fileId: item.id,
						blob,
						signal,
					});
					if (outcome === "ok") announceThumbnail(providerId, accountId, item.id);
					return outcome === "ok";
				};
				const worker = async () => {
					while (!signal.aborted && next < items.length) {
						const item = items[next++];
						const ok = await one(item).catch(() => false);
						if (signal.aborted) return;
						if (ok) made++;
						else failed++;
						progress();
					}
				};
				await Promise.all(Array.from({ length: Math.min(PARALLEL, items.length) }, worker));

				const parts = [made === 1 ? "1 thumbnail made" : `${made} thumbnails made`];
				if (failed) parts.push(`${failed} couldn't be made (the bucket may not allow reading them from this site)`);
				if (signal.aborted) parts.push("stopped");
				if (body.truncated) parts.push("only the first part of this large folder was checked");
				(failed && !made ? toast.warning : toast.success)(`${parts.join(" · ")}.`, { id: toastId, action: undefined });
			} catch (error) {
				if (signal.aborted) toast.info("Stopped making thumbnails.", { id: toastId, action: undefined });
				else toast.error(error instanceof Error ? error.message : "Thumbnails couldn't be made", { id: toastId, action: undefined });
			} finally {
				running.current = null;
			}
		},
		[clientPromise, providerId, accountId]
	);

	return { available: providerId === "s3", run };
}
