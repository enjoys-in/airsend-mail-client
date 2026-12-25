import { serviceFetch } from "@/app/v2/(version-2)/(home)/files/_lib/service-unavailable";
import type { CreateS3AccountSchema, CreateTelegramAccountSchema, DriveProvider } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { providerToSlug } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import env from "@/app/v2/(version-2)/(home)/files/_packages/env/client";
import { SESSION_QUERY_KEY } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import { useFilesNavigate } from "@/app/v2/(version-2)/(home)/files/_lib/files-nav";
import { showWarnings, StorageApiError, type StorageWarning } from "@/app/v2/(version-2)/(home)/files/_hooks/useStorageEdit";

type CreatedAccount = {
	id: string;
	accountId: string;
	providerId: DriveProvider;
	nickname?: string | null;
	warnings?: StorageWarning[];
};

async function postAccount(path: "s3" | "telegram", body: unknown, fallbackMessage: string): Promise<CreatedAccount> {
	const response = await serviceFetch(`${env.VITE_BACKEND_URL}/api/account/${path}`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		credentials: "include",
		body: JSON.stringify(body),
	});
	const payload = (await response.json().catch(() => null)) as
		| (Partial<CreatedAccount> & { message?: string; code?: string; field?: string; data?: CreatedAccount })
		| null;
	// The server names the field the error is about (botToken, chatId, chatType...), so the form shows it there.
	if (!response.ok)
		throw new StorageApiError(payload?.message || fallbackMessage, response.status, payload?.code, payload?.field);
	// The backend answers with the account itself (some responses wrap it in `data`).
	const account = (payload?.data ?? payload) as CreatedAccount | null;
	if (!account?.accountId || !account.providerId) throw new Error(fallbackMessage);
	return account;
}

/** After the organization's storage is added: refresh the lists and open the new account's files. */
function useAfterConnect() {
	const queryClient = useQueryClient();
	const navigate = useFilesNavigate();
	return async (account: CreatedAccount) => {
		// e.g. a basic Telegram group: the bot may delete its files there only within 48 hours.
		showWarnings(account.warnings);
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: ["accounts"] }),
			queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY }),
		]);
		const providerSlug = providerToSlug(account.providerId);
		if (providerSlug) {
			navigate({
				to: "/dashboard/$providerSlug/$accountId",
				params: { providerSlug, accountId: account.accountId },
			});
		}
	};
}

/** POST /api/account/s3 - connect an S3-compatible bucket. */
export function useCreateS3Account() {
	const afterConnect = useAfterConnect();
	return useMutation({
		mutationFn: (data: CreateS3AccountSchema) =>
			postAccount(
				"s3",
				{ ...data, endpoint: data.endpoint || undefined, nickname: data.nickname || null },
				"Failed to add S3 account"
			),
		onSuccess: afterConnect,
	});
}

/** POST /api/account/telegram - connect a Telegram chat through a bot. */
export function useCreateTelegramAccount() {
	const afterConnect = useAfterConnect();
	return useMutation({
		mutationFn: (data: CreateTelegramAccountSchema) =>
			postAccount(
				"telegram",
				{ ...data, nickname: data.nickname || undefined },
				"Failed to add Telegram account"
			),
		onSuccess: afterConnect,
	});
}
