import { NewHeaderButton } from "./new-actions";

/** The header's New menu (Upload files / Upload folder / New folder). The dialogs belong to NewActionsProvider. */
export function UploadButton({ name }: { name: string }) {
	return <NewHeaderButton name={name} />;
}
