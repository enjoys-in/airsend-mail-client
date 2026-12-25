import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { configureNamespace, getCached, setCached } from "@/lib/cache";
import { serviceFetch } from "@/app/v2/(version-2)/(home)/files/_lib/service-unavailable";
import { filesCacheScope } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import { filesCacheKey } from "@/app/v2/(version-2)/(home)/files/_lib/files-cache-keys";
import env from "@/app/v2/(version-2)/(home)/files/_packages/env/client";
import type { LimitedAccessAccount } from "@/app/v2/(version-2)/(home)/files/_packages/shared";

// Editing a storage account (PUT /api/account/:id) and finding a Telegram bot's chats (POST
// /api/account/telegram/detect-chats), for owners and admins. Errors carry the server's `code` and the request `field`
// they are about, so forms show them next to that field. Secrets (bot token, Telegram API hash, S3 secret key, Google
// client secret) are only ever sent, never read back or stored: the server returns masked hints.

/** A files-server error: `{ message, code?, field? }` plus the HTTP status. */
export class StorageApiError extends Error {
	constructor(
		message: string,
		readonly status: number,
		readonly code?: string,
		readonly field?: string
	) {
		super(message);
		this.name = "StorageApiError";
	}
}

export type StorageWarning = { code: string; message?: string };

async function request<T>(path: string, init: RequestInit, fallback: string): Promise<T> {
	const response = await serviceFetch(`${env.VITE_BACKEND_URL}${path}`, {
		credentials: "include",
		...init,
		headers: { "Content-Type": "application/json", ...init.headers },
	});
	const body = (await response.json().catch(() => null)) as
		| (Record<string, unknown> & { message?: string; code?: string; field?: string })
		| null;
	if (!response.ok) throw new StorageApiError(body?.message || fallback, response.status, body?.code, body?.field);
	return body as T;
}

export function showWarnings(warnings: StorageWarning[] | undefined) {
	for (const w of warnings ?? []) {
		toast.warning(
			w.message ||
				(w.code === "old_files_unreadable"
					? "Files uploaded before this change can no longer be read with the new bot."
					: "Saved, with a warning from the server.")
		);
	}
}

// ── Telegram chats ─────────────────────────────────

export type TelegramChatType = "group" | "channel";

export type DetectedChat = {
	id: string;
	title: string;
	type: TelegramChatType;
	kind: "supergroup" | "group" | "channel";
	botIsAdmin: boolean;
	canPost: boolean;
	canDelete: boolean;
};

export type DetectChatsResult = {
	bot: { id: number | string; username: string };
	chats: DetectedChat[];
	reason?: "webhook" | "no_updates";
};

/** A new token, or the stored token of an existing account (its ROW id). */
export type DetectSource = { botToken: string } | { accountId: string };

// The chats an existing account's bot sees: kept per account (never per token) and only briefly.
configureNamespace("files:tg-chats", { maxEntries: 20, maxBytes: 128 * 1024, maxAge: 10 * 60 * 1000 });

function chatsKey(accountId: string): string | null {
	const scope = filesCacheScope();
	return scope ? filesCacheKey(scope, "files:tg-chats", [accountId]) : null;
}

/** The last list found for an existing account, if it is recent. */
export async function cachedChats(accountId: string): Promise<DetectChatsResult | undefined> {
	const key = chatsKey(accountId);
	return key ? getCached<DetectChatsResult>(key).catch(() => undefined) : undefined;
}

export function useDetectChats() {
	return useMutation({
		mutationFn: async (source: DetectSource) => {
			const result = await request<DetectChatsResult>(
				"/api/account/telegram/detect-chats",
				{ method: "POST", body: JSON.stringify(source) },
				"Couldn't reach Telegram."
			);
			if ("accountId" in source) {
				const key = chatsKey(source.accountId);
				if (key) void setCached(key, { bot: result.bot, chats: result.chats, reason: result.reason }).catch(() => undefined);
			}
			return result;
		},
	});
}

// ── edit ────────────────────────────────────────────

export type TelegramEdit = {
	nickname?: string | null;
	botToken?: string;
	chatId?: string;
	chatType?: TelegramChatType;
	acknowledgeUnreadableFiles?: boolean;
	/** The account's own Telegram app (my.telegram.org/apps); the hash is write-only. */
	apiId?: string;
	apiHash?: string;
};
export type S3Edit = {
	nickname?: string | null;
	accessKeyId?: string;
	secretAccessKey?: string;
	region?: string;
	endpoint?: string | null;
	bucketName?: string;
	forcePathStyle?: boolean;
};
/** Google Drive: a replaced client secret of the same OAuth client (write-only). Another client needs a reconnect. */
export type GoogleEdit = { nickname?: string | null; clientSecret?: string };

type EditResponse = { account?: LimitedAccessAccount; warnings?: StorageWarning[] };

/** PUT /api/account/:id. On success the stored storage list (files:accounts) gets the new account at once. */
export function useEditStorage() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ id, changes }: { id: string; changes: TelegramEdit | S3Edit | GoogleEdit }) =>
			request<EditResponse>(
				`/api/account/${encodeURIComponent(id)}`,
				{ method: "PUT", body: JSON.stringify(changes) },
				"Couldn't save the storage."
			),
		onSuccess: async ({ account }, { id }) => {
			if (account) {
				queryClient.setQueryData<LimitedAccessAccount[]>(["accounts"], old =>
					old?.map(a =>
						a.id === id
							? { ...a, ...account, createdAt: new Date(account.createdAt), updatedAt: new Date(account.updatedAt) }
							: a
					)
				);
			}
			await queryClient.invalidateQueries({ queryKey: ["accounts"] });
		},
	});
}
