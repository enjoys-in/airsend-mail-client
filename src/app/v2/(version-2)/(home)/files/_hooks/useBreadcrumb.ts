//  TODO: Find a better implementation of this that provides instant breadcrumb fetching

import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import type { DriveProviderClient } from "@/app/v2/(version-2)/(home)/files/_utils/client";
import { handleUnauthorizedError } from "@/app/v2/(version-2)/(home)/files/_utils/client";
import { useQuery } from "@tanstack/react-query";
import { usePersistedQuery } from "@/app/v2/(version-2)/(home)/files/_lib/files-list-cache";

export interface BreadcrumbItem {
	id: string;
	name: string;
}

export function useBreadcrumbPath(fileId?: string) {
	const { clientPromise, providerId, accountId } = useAccountProvider();
	// Walking up to the root costs one request per level: the stored path shows at once.
	usePersistedQuery(
		["breadcrumbs", fileId],
		{ ns: "files:breadcrumbs", parts: [providerId, accountId, fileId] },
		!!providerId && !!accountId && !!fileId && fileId !== "root"
	);

	return useQuery({
		queryKey: ["breadcrumbs", fileId],
		queryFn: async () => {
			if (!fileId) return [];

			const breadcrumbs: BreadcrumbItem[] = [];
			let currentId = fileId;

			while (currentId !== "root") {
				const BASE_FILE_CLIENT = await getBaseFileClient(clientPromise);
				const response = await handleUnauthorizedError(
					() =>
						BASE_FILE_CLIENT[":fileId"].$get({
							param: { fileId: currentId },
							query: { returnedValues: ["id", "name", "parents"] },
						}),
					"Failed to fetch file"
				);

				const file = await response.json();

				if (file.parentId !== "root") {
					breadcrumbs.unshift({
						id: file.id,
						name: file.name,
					});
				}

				currentId = file.parentId;
			}

			return breadcrumbs;
		},
		enabled: !!fileId || fileId !== "root",
		placeholderData: prevData => prevData,
	});
}

async function getBaseFileClient(clientPromise: Promise<DriveProviderClient>) {
	const client = await clientPromise;
	const BASE_FILE_CLIENT = client.api.files;
	return BASE_FILE_CLIENT;
}
