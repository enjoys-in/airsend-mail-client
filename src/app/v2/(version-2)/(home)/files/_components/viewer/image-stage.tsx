import { useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { Maximize, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";

// An image in the viewer: zoom (buttons, wheel, double-click), pan by dragging once zoomed in, rotate by 90°.

const MIN = 1;
const MAX = 8;
const clamp = (v: number) => Math.min(MAX, Math.max(MIN, v));

export function ImageStage({ src, alt }: { src: string; alt: string }) {
	const [view, setView] = useState({ scale: 1, x: 0, y: 0, rotate: 0 });
	const drag = useRef<{ id: number; x: number; y: number } | null>(null);

	const zoom = (factor: number) =>
		setView(v => {
			const scale = clamp(v.scale * factor);
			return scale === 1 ? { ...v, scale, x: 0, y: 0 } : { ...v, scale };
		});
	const reset = () => setView(v => ({ ...v, scale: 1, x: 0, y: 0 }));

	const onWheel = (e: WheelEvent) => zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15);
	const onPointerDown = (e: PointerEvent) => {
		if (view.scale === 1) return;
		drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	};
	const onPointerMove = (e: PointerEvent) => {
		const d = drag.current;
		if (!d || d.id !== e.pointerId) return;
		const dx = e.clientX - d.x;
		const dy = e.clientY - d.y;
		drag.current = { id: d.id, x: e.clientX, y: e.clientY };
		setView(v => ({ ...v, x: v.x + dx, y: v.y + dy }));
	};
	const onPointerUp = () => {
		drag.current = null;
	};

	return (
		<div className="relative flex size-full items-center justify-center overflow-hidden">
			<div
				className="flex size-full touch-none select-none items-center justify-center"
				onWheel={onWheel}
				onPointerDown={onPointerDown}
				onPointerMove={onPointerMove}
				onPointerUp={onPointerUp}
				onPointerCancel={onPointerUp}
				onDoubleClick={() => (view.scale === 1 ? zoom(2) : reset())}
				style={{ cursor: view.scale > 1 ? "grab" : "zoom-in" }}
			>
				{/* eslint-disable-next-line @next/next/no-img-element -- a blob: or short-lived storage URL */}
				<img
					src={src}
					alt={alt}
					draggable={false}
					className="max-h-full max-w-full object-contain transition-transform duration-150 ease-out"
					style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale}) rotate(${view.rotate}deg)` }}
				/>
			</div>
			<div
				className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-white/10 bg-black/60 p-1 text-white backdrop-blur"
				role="toolbar"
				aria-label="Image"
			>
				<StageButton label="Zoom out" onClick={() => zoom(1 / 1.5)} disabled={view.scale <= MIN}>
					<ZoomOut />
				</StageButton>
				<span className="w-12 text-center text-xs tabular-nums" aria-live="polite">
					{Math.round(view.scale * 100)}%
				</span>
				<StageButton label="Zoom in" onClick={() => zoom(1.5)} disabled={view.scale >= MAX}>
					<ZoomIn />
				</StageButton>
				<StageButton label="Fit" onClick={reset} disabled={view.scale === 1 && !view.x && !view.y}>
					<Maximize />
				</StageButton>
				<StageButton label="Rotate" onClick={() => setView(v => ({ ...v, rotate: (v.rotate + 90) % 360 }))}>
					<RotateCw />
				</StageButton>
			</div>
		</div>
	);
}

function StageButton({
	label,
	onClick,
	disabled,
	children,
}: {
	label: string;
	onClick: () => void;
	disabled?: boolean;
	children: React.ReactNode;
}) {
	return (
		<Button
			variant="ghost"
			size="icon"
			className="size-8 rounded-lg text-white hover:bg-white/15 hover:text-white disabled:opacity-40 [&_svg]:size-4"
			onClick={onClick}
			disabled={disabled}
			title={label}
		>
			{children}
			<span className="sr-only">{label}</span>
		</Button>
	);
}
