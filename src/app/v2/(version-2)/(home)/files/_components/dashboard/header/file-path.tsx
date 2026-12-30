import { type BreadcrumbItem as BreadcrumbItemType } from "../../../_hooks/useBreadcrumb";
import { AnimatePresence, motion, type Variants } from "framer-motion";
import { useDashboardSearch, useFilesNavigate } from "../../../_lib/files-nav";
import { useBreadcrumbPath } from "../../../_hooks/useBreadcrumb";
import { pointerIntersection } from "@dnd-kit/collision";
import { useDroppable } from "@dnd-kit/react";
import { ChevronRight, HardDrive } from "lucide-react";
import { cn } from "@/lib/utils";
import { useEffect, useRef } from "react";

// Define animation variants for slide-in/slide-out
const variants: Variants = {
	hidden: { opacity: 0, x: -10 }, // Starts hidden, slightly to the right
	visible: {
		opacity: 1,
		x: 0,
		transition: {
			type: "spring", // Use a spring animation for a natural feel
			stiffness: 250,
			damping: 30,
		},
	},
	exit: {
		opacity: 0,
		x: -20,
		transition: {
			ease: "easeInOut",
			duration: 0.2, // Faster exit
		},
	},
};

const DROP_TARGET = "bg-primary/10 text-primary ring-2 ring-primary/60";
const CRUMB =
	"flex h-7 items-center gap-1.5 rounded-md px-1.5 text-sm transition-colors hover:bg-accent/60 hover:text-foreground";

/** Where you are: "My files", then each folder down to the open one. Every crumb is also a drop target for a move. */
export function FileBreadcrumb() {
	const searchParams = useDashboardSearch();
	const navigate = useFilesNavigate();
	const currentFileId = searchParams.folderId || "";
	const { data } = useBreadcrumbPath(currentFileId);

	// Handle clicking a folder navigation
	function handleFolderClick(id: string) {
		navigate({
			search: { ...searchParams, folderId: id },
		});
	}

	// Handle clicking the home icon to remove folderId
	function handleHomeClick() {
		if (!searchParams.folderId) return;

		const { folderId, ...restSearchParams } = searchParams;
		navigate({
			search: restSearchParams,
		});
	}

	const { ref: droppableRef, isDropTarget } = useDroppable({
		id: `droppable-root`,
		accept: "files",
		data: { id: "root" },
		collisionDetector: pointerIntersection,
	});

	const atRoot = !data || data.length === 0;

	// Keep the current folder (the last crumb) in view when the path is wider than the header, as on phones
	const navRef = useRef<HTMLElement>(null);
	useEffect(() => {
		const nav = navRef.current;
		if (nav) nav.scrollLeft = nav.scrollWidth;
	}, [data]);

	return (
		<nav ref={navRef} aria-label="Folder path" className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
			<ol className="flex items-center gap-0.5 whitespace-nowrap">
				<AnimatePresence mode="popLayout">
					<li key="root" ref={droppableRef} className="flex items-center">
						<button
							type="button"
							onClick={handleHomeClick}
							className={cn(
								CRUMB,
								atRoot ? "font-semibold text-foreground" : "text-muted-foreground",
								isDropTarget && DROP_TARGET
							)}
						>
							<HardDrive className="size-4 shrink-0" />
							{/* Inside a folder on phones, the icon alone stands for "My files" */}
							<span className={cn(!atRoot && "hidden sm:inline")}>My files</span>
						</button>
					</li>

					{/* Breadcrumb items */}
					{data?.map((item, index) => (
						<FileBreadcrumbItem
							key={`${item.id}-${index < data.length - 1}`} // (index < data.length - 1) to make sure the last two item re-render on changes - this also affect the animation
							item={item}
							handleFolderClick={handleFolderClick}
							isLast={index === data.length - 1}
						/>
					))}
				</AnimatePresence>
			</ol>
		</nav>
	);
}

function FileBreadcrumbItem({
	item,
	handleFolderClick,
	isLast,
}: {
	item: BreadcrumbItemType;
	handleFolderClick: (id: string) => void;
	isLast: boolean;
}) {
	const { ref: droppableRef, isDropTarget } = useDroppable({
		id: `droppable-${item.id}`,
		accept: "files",
		data: { id: item.id },
		collisionDetector: pointerIntersection,
	});

	return (
		<motion.li
			variants={variants}
			initial="hidden"
			animate="visible"
			exit="exit"
			layout
			className="flex items-center gap-0.5"
			// The open folder is not a drop target (a file is already in it).
			ref={isLast ? undefined : droppableRef}
		>
			<ChevronRight className="size-3.5 shrink-0 text-muted-foreground/50" aria-hidden />
			<button
				type="button"
				onClick={() => handleFolderClick(item.id)}
				aria-current={isLast ? "page" : undefined}
				className={cn(
					CRUMB,
					"max-w-[8rem] sm:max-w-[12rem]",
					isLast ? "font-semibold text-foreground" : "text-muted-foreground",
					!isLast && isDropTarget && DROP_TARGET
				)}
			>
				<span className="truncate">{item.name}</span>
			</button>
		</motion.li>
	);
}
