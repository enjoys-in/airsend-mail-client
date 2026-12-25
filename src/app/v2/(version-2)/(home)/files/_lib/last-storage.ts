// The storage account last opened in this tab, so the Files sidebar on Settings and Configure (which have no storage in
// their URL) keeps showing it. Only ids: no names or data.

const KEY = "files:last-storage";

export type StorageRef = { providerId: string; accountId: string };

export function rememberStorage(ref: StorageRef): void {
	try {
		window.sessionStorage.setItem(KEY, JSON.stringify(ref));
	} catch {
		// storage blocked: the sidebar falls back to the default storage
	}
}

export function lastStorage(): StorageRef | null {
	try {
		const raw = window.sessionStorage.getItem(KEY);
		const ref = raw ? (JSON.parse(raw) as Partial<StorageRef>) : null;
		return ref?.providerId && ref.accountId ? { providerId: ref.providerId, accountId: ref.accountId } : null;
	} catch {
		return null;
	}
}
