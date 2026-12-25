import { useDriveInfo } from "@/app/v2/(version-2)/(home)/files/_hooks/useDriveOps";
import { HardDrive, Moon, Plus, Settings, Sun } from "lucide-react";
import { formatFileSize } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { Link, useMatchRoute } from "@tanstack/react-router";
import { useOrganization } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { SidebarRow, sidebarRowClass } from "./sidebar-ui";

/**
 * Storage used (drawn like the mail sidebar's quota), then the flat page links: Storage, Add storage (owners and admins),
 * Settings, and the theme switch.
 */
export default function StorageFooter({ onNavigate }: { onNavigate?: () => void }) {
	const { data, error, isError, isPending } = useDriveInfo();
	const [usedSpace, setUsedSpace] = useState<number>(0);
	const [totalSpace, setTotalSpace] = useState<number>(0);
	const [usagePercent, setUsagePercent] = useState<number>(0);
	const [isMounted, setIsMounted] = useState(false);
	const matchRoute = useMatchRoute();
	const on = (to: string, fuzzy = false) => !!matchRoute({ to, fuzzy });
	const { canManageStorage } = useOrganization();

	// Theme belongs to AirSend (next-themes, set up by the host layout); this only reads and flips it. Nimbus used to
	// force the <html> class from localStorage on every mount, which fought the host's theme.
	const { resolvedTheme, setTheme } = useTheme();
	const theme = resolvedTheme === "dark" ? "dark" : "light";
	useEffect(() => setIsMounted(true), []);

	const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");

	useEffect(() => {
		if (isError && error) {
			toast.error("Failed to load storage details.");
		}
	}, [isError, error]);

	useEffect(() => {
		if (data) {
			// Calculate percentage using the new data values to avoid race conditions
			const newUsedSpace = data.usedSpace;
			const newTotalSpace = data.totalSpace;
			const percent = Number(newTotalSpace) > 0 ? Math.floor((Number(newUsedSpace) / Number(newTotalSpace)) * 100) : 0;

			// Batch state updates to avoid race conditions
			setUsedSpace(newUsedSpace);
			setTotalSpace(newTotalSpace);
			setUsagePercent(percent);
		}
	}, [data]);

	const barWidth = usagePercent > 0 ? Math.max(usagePercent, 0.5) : 0;

	return (
		<div className="flex flex-col gap-1 border-t border-border/40 px-2 py-2">
			<div className="flex cursor-default flex-col gap-1.5 px-2 py-1.5">
				<div className="flex items-center justify-between gap-2">
					<div className="flex min-w-0 items-center gap-1.5">
						<HardDrive size={11} className="shrink-0 text-muted-foreground/50" />
						{isPending ? (
							<div className="h-3 w-28 animate-pulse rounded bg-muted" />
						) : (
							<span className="truncate text-[11px] text-muted-foreground">
								<span className={cn("font-medium", usagePercent < 80 ? "text-foreground" : "text-red-500")}>
									{fileSizeText(isError, usedSpace)}
								</span>
								<span className="text-muted-foreground/50"> of {fileSizeText(isError, totalSpace)}</span>
							</span>
						)}
					</div>
					{!isPending && <span className="shrink-0 text-[10px] text-muted-foreground/70">{usagePercent}% used</span>}
				</div>
				<div
					className="h-1 w-full overflow-hidden rounded-full bg-muted/50"
					role="progressbar"
					aria-label="Storage used"
					aria-valuenow={usagePercent}
					aria-valuemin={0}
					aria-valuemax={100}
				>
					<div
						className={cn(
							"h-full rounded-full transition-all duration-500 ease-out",
							usagePercent < 50 ? "bg-emerald-500" : usagePercent < 80 ? "bg-amber-500" : "bg-red-500"
						)}
						style={{ width: `${barWidth}%` }}
					/>
				</div>
			</div>
			<Link to="/configure/storage" className={sidebarRowClass(on("/configure/storage"))} onClick={onNavigate}>
				<HardDrive className="size-4 shrink-0" />
				<span>Storage</span>
			</Link>
			{canManageStorage && (
				<Link
					to="/configure/storage/new"
					className={sidebarRowClass(on("/configure/storage/new", true))}
					onClick={onNavigate}
				>
					<Plus className="size-4 shrink-0" />
					<span>Add storage</span>
				</Link>
			)}
			<Link to="/dashboard/settings" className={sidebarRowClass(on("/dashboard/settings"))} onClick={onNavigate}>
				<Settings className="size-4 shrink-0" />
				<span>Settings</span>
			</Link>
			<SidebarRow onClick={toggleTheme}>
				{isMounted && (theme === "dark" ? <Sun className="size-4 shrink-0" /> : <Moon className="size-4 shrink-0" />)}
				<span>Theme</span>
			</SidebarRow>
		</div>
	);
}

function fileSizeText(isError: boolean, num: number | undefined) {
	return isError || !num ? "--" : formatFileSize(num);
}
