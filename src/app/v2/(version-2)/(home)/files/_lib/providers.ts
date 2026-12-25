import type { DriveProvider } from "@/app/v2/(version-2)/(home)/files/_packages/shared";

/** Display names for the storage providers the files app supports. */
export const PROVIDER_LABELS: Record<DriveProvider, string> = {
	s3: "S3-compatible",
	telegram: "Telegram",
	google: "Google Drive",
};

export function providerLabel(providerId: string): string {
	return PROVIDER_LABELS[providerId as DriveProvider] ?? providerId;
}
