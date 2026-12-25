import { driveProviderSchema } from "./provider";
import { limitedStringSchema } from "./string";
import z from "zod";

export const nicknameSchema = limitedStringSchema.nullable();

/**
 * What the server shows of an account's settings, masked: never a token or a secret. Telegram: the bot and chat (null on
 * accounts connected before chat details were recorded, until edited once); S3: bucket, region, endpoint and the last
 * characters of the access key; Google: the account's email.
 */
export const accountHintsSchema = z.object({
	botUsername: z.string().nullish(),
	chatId: z.string().nullish(),
	chatTitle: z.string().nullish(),
	chatType: z.enum(["group", "channel"]).nullish(),
	chatKind: z.enum(["supergroup", "group", "channel"]).nullish(),
	bucketName: z.string().nullish(),
	region: z.string().nullish(),
	endpoint: z.string().nullish(),
	accessKeyIdHint: z.string().nullish(),
	forcePathStyle: z.boolean().nullish(),
	email: z.string().nullish(),
});

export const limitedAccessAccountSchema = z.object({
	id: z.string(),
	providerId: driveProviderSchema,
	accountId: z.string(),
	nickname: nicknameSchema.optional(),
	// The organization's default storage (set by an owner or admin).
	isDefault: z.boolean().optional(),
	// Google Drive: the grant was revoked or expired, so an owner or admin has to connect it again.
	needsReconnect: z.boolean().optional(),
	hints: accountHintsSchema.partial().nullish(),
	createdAt: z.date(),
	updatedAt: z.date(),
});

export const updateAccountSchema = z.object({
	id: z.string(),
	nickname: nicknameSchema,
});

export const createS3AccountSchema = z.object({
	accessKeyId: z.string().min(1, "Access Key ID is required"),
	secretAccessKey: z.string().min(1, "Secret Access Key is required"),
	region: z.string().min(1, "Region is required"),
	bucketName: z.string().min(1, "Bucket name is required"),
	endpoint: z.url().optional(),
	// Path-style URLs (bucket in the path), which MinIO and some S3-compatible servers need. Sent only when turned on.
	forcePathStyle: z.boolean().optional(),
	nickname: nicknameSchema,
});

export const createTelegramAccountSchema = z.object({
	botToken: z.string().min(1, "Bot token is required"),
	chatId: z.string().trim().min(1, "Chat ID is required"),
	// The kind of chat the files go to; the server checks it matches the chat.
	chatType: z.enum(["group", "channel"]).optional(),
	nickname: nicknameSchema.optional(),
});

export type LimitedAccessAccount = z.infer<typeof limitedAccessAccountSchema>;
export type AccountHints = z.infer<typeof accountHintsSchema>;
export type UpdateAccountSchema = z.infer<typeof updateAccountSchema>;
export type CreateS3AccountSchema = z.infer<typeof createS3AccountSchema>;
export type CreateTelegramAccountSchema = z.infer<typeof createTelegramAccountSchema>;
