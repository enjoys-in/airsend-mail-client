import { useAppSelector } from "@/store/hooks";
import { resolveAssetUrl } from "@/lib/utils";

/**
 * The AirSend profile picture for the signed-in account. Files has no avatar of its own (its user row's `image` is
 * empty), so it shows the one set in AirSend, the same picture the mail sidebar and account switcher use.
 * Only the current account's picture is used, and only when the email matches, so another account's photo never shows.
 */
export function useAirsendAvatar(email: string | null | undefined, fallback?: string | null): string | null {
	const current = useAppSelector(state => state.accounts.currAccount);
	const matches = !!email && !!current?.email && current.email.toLowerCase() === email.toLowerCase();
	return (matches ? resolveAssetUrl(current?.avatar_url) : undefined) || fallback || null;
}
