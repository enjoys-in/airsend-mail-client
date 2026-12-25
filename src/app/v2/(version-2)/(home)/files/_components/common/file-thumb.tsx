import { useEffect, useRef, useState, type ReactNode } from "react";
import { Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { filesBlobScope } from "@/app/v2/(version-2)/(home)/files/_hooks/useFileOperations";
import { markThumbnailMissing, useThumbnail, wantsThumbnail } from "@/app/v2/(version-2)/(home)/files/_hooks/useThumbnail";
import { fileGroupOf } from "@/app/v2/(version-2)/(home)/files/_lib/file-types";
import type { File } from "@/app/v2/(version-2)/(home)/files/_packages/shared";

/** Whether an element is (nearly) on screen: thumbnails load only then. */
export function useNearScreen<T extends Element>() {
	const ref = useRef<T | null>(null);
	const [near, setNear] = useState(() => typeof IntersectionObserver === "undefined");
	useEffect(() => {
		const node = ref.current;
		if (!node || near) return;
		const observer = new IntersectionObserver(entries => entries.some(e => e.isIntersecting) && setNear(true), {
			rootMargin: "200px",
		});
		observer.observe(node);
		return () => observer.disconnect();
	}, [near]);
	return [ref, near] as const;
}

/**
 * A file's thumbnail, loaded when it scrolls into view, or `fallback` (its type icon) when it has none. Videos get a
 * play mark.
 */
export function FileThumb({
	file,
	size = 256,
	fallback,
	className,
	imgClassName,
}: {
	file: File;
	size?: number;
	fallback: ReactNode;
	className?: string;
	imgClassName?: string;
}) {
	const { providerId, accountId } = useAccountProvider();
	const [ref, near] = useNearScreen<HTMLDivElement>();
	const url = useThumbnail(file, size, near && wantsThumbnail(file));
	const [failed, setFailed] = useState<string | null>(null);
	const show = url && failed !== url;
	return (
		<div ref={ref} className={cn("relative flex items-center justify-center overflow-hidden", className)}>
			{show ? (
				// eslint-disable-next-line @next/next/no-img-element -- a blob: or short-lived storage URL, not a static asset
				<img
					src={url}
					alt=""
					loading="lazy"
					draggable={false}
					className={cn("size-full object-cover", imgClassName)}
					onError={() => {
						setFailed(url);
						markThumbnailMissing(file, size, filesBlobScope(providerId, accountId));
					}}
				/>
			) : (
				fallback
			)}
			{show && fileGroupOf(file) === "video" && (
				<span className="absolute inset-0 flex items-center justify-center">
					<span className="flex size-8 items-center justify-center rounded-full bg-black/50 text-white">
						<Play className="size-4 fill-current" />
					</span>
				</span>
			)}
		</div>
	);
}
