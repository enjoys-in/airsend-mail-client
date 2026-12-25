import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CreatePinnedFile, DriveInfo, PinnedFile } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { handleUnauthorizedError } from "@/app/v2/(version-2)/(home)/files/_utils/client";
import { usePersistedQuery } from "@/app/v2/(version-2)/(home)/files/_lib/files-list-cache";

export const useDriveInfo = () => {
	const { clientPromise, providerId, accountId } = useAccountProvider();
	usePersistedQuery(
		["driveInfo", providerId, accountId],
		{ ns: "files:drive-info", parts: [providerId, accountId] },
		!!providerId && !!accountId
	);

	return useQuery<DriveInfo>({
		queryKey: ["driveInfo", providerId, accountId],
		queryFn: async () => {
			const client = await clientPromise;
			const response = await handleUnauthorizedError(
				() => client.api.drives.about.$get(),
				"Failed to fetch drive info"
			);

			const data = await response.json();
			return data;
		},
		enabled: !!providerId && !!accountId,
	});
};

const PINNED_FILES_QUERY_KEY = "pinnedFiles";

export const usePinnedFiles = () => {
	const { clientPromise, providerId, accountId } = useAccountProvider();
	usePersistedQuery(
		[PINNED_FILES_QUERY_KEY],
		{ ns: "files:pinned", parts: [providerId, accountId] },
		!!providerId && !!accountId
	);

	return useQuery<PinnedFile[]>({
		queryKey: [PINNED_FILES_QUERY_KEY],
		queryFn: async () => {
			const client = await clientPromise;
			const response = await handleUnauthorizedError(
				() => client.api.drives.pinned.$get(),
				"Failed to fetch pinned files"
			);

			const data = await response.json();
			// Convert the raw data to match the PinnedFile type
			return data.map((file: PinnedFile) => ({
				...file,
				createdAt: new Date(file.createdAt),
				updatedAt: new Date(file.updatedAt),
			}));
		},
		enabled: !!providerId && !!accountId,
	});
};

export const usePinFile = () => {
	const { clientPromise, accountId } = useAccountProvider();

	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (data: Omit<CreatePinnedFile, "accountId">) => {
			const client = await clientPromise;
			// wait till clientPromise is resolved
			if (!accountId) return false;

			const response = await handleUnauthorizedError(
				() =>
					client.api.drives.pinned.$post({
						query: {
							...data,
							accountId,
						},
					}),
				"Failed to pin file"
			);

			const res = await response.json();
			return res.success;
		},
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: [PINNED_FILES_QUERY_KEY] });
		},
	});
};

export const useUnpinFile = () => {
	const { clientPromise } = useAccountProvider();

	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (id: string) => {
			const client = await clientPromise;
			const response = await handleUnauthorizedError(
				() =>
					client.api.drives.pinned[":id"].$delete({
						param: {
							id,
						},
					}),
				"Failed to unpin file"
			);

			const res = await response.json();
			return res.success;
		},
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: [PINNED_FILES_QUERY_KEY] });
		},
	});
};
