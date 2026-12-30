import { DragDropProvider, KeyboardSensor, PointerSensor } from "@dnd-kit/react";
import { useMoveFile } from "../../_hooks/useFileOperations";

/**
 * No drag by touch: it started after a 250ms press and cancelled the long-press menu, the touch way to an item's
 * actions. On touch, moving goes through Select and the selection bar's Move. Mouse and pen drag as before.
 */
const SENSORS = [
	PointerSensor.configure({
		preventActivation: (event, source) =>
			event.pointerType === "touch" || !!PointerSensor.defaults.preventActivation?.(event, source),
	}),
	KeyboardSensor,
];

export default function DndKitProvider({ children, parentId }: { children: React.ReactNode; parentId: string }) {
	const { mutate: moveFile } = useMoveFile();

	return (
		<DragDropProvider
			sensors={SENSORS}
			onDragEnd={event => {
				const { operation, canceled } = event;
				const { source, target } = operation;

				if (canceled || !target || !source) return;

				const targetParentId = target.data.id;
				const sourceId = source.data.id;

				if (!targetParentId || !sourceId || targetParentId === sourceId) return;

				moveFile({
					sourceId,
					targetParentId,
					parentId,
				});
			}}
		>
			{children}
		</DragDropProvider>
	);
}
