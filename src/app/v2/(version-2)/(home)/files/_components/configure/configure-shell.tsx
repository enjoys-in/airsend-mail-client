import { Link, Outlet } from "@tanstack/react-router";
import { ArrowLeft, HardDrive, Plus, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrganization, type OrganizationRole } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import { cn } from "@/lib/utils";

const ROLE_LABEL: Record<OrganizationRole, string> = { owner: "Owner", admin: "Admin", member: "Member" };

const navLink =
	"flex h-8 items-center gap-2 rounded-lg px-2.5 text-[13px] text-muted-foreground transition-colors duration-150 hover:bg-accent/50 hover:text-foreground";
const navLinkActive = "bg-accent font-medium text-accent-foreground hover:bg-accent";

/**
 * Frame of the /configure routes: a header with the way back to the files, the user's role in the organization, and a
 * left menu. Owners and admins get the extra "Add storage" entry; members only see where the files live.
 */
export function ConfigureShell() {
	const { organization, canManageStorage, isPending } = useOrganization();

	return (
		<div className="flex min-h-full flex-col">
			<header className="flex min-h-12 shrink-0 flex-wrap items-center gap-2 border-b border-border/40 bg-background px-3 py-1.5 md:px-4">
				<Button asChild variant="ghost" size="icon" className="size-8 rounded-lg">
					<Link to="/dashboard">
						<ArrowLeft className="h-4 w-4" />
						<span className="sr-only">Back to files</span>
					</Link>
				</Button>
				<div className="min-w-0 flex-1">
					<h1 className="text-sm font-semibold leading-tight">Configure</h1>
					<p className="text-muted-foreground truncate text-xs">
						{organization ? `Storage for ${organization.name}` : "Storage for your organization"}
					</p>
				</div>
				{isPending ? (
					<Skeleton className="h-6 w-20 rounded-full" />
				) : (
					organization && (
						<Badge variant={canManageStorage ? "default" : "secondary"} className="gap-1">
							<ShieldCheck className="h-3 w-3" />
							{ROLE_LABEL[organization.role]}
						</Badge>
					)
				)}
			</header>

			<div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 md:flex-row md:p-6">
				<nav aria-label="Configure" className="flex shrink-0 gap-0.5 overflow-x-auto md:w-52 md:flex-col">
					<Link
						to="/configure/storage"
						activeOptions={{ exact: true }}
						className={navLink}
						activeProps={{ className: cn(navLink, navLinkActive), "aria-current": "page" }}
					>
						<HardDrive className="h-4 w-4" />
						Storage
					</Link>
					{canManageStorage && (
						<Link
							to="/configure/storage/new"
							className={navLink}
							activeProps={{ className: cn(navLink, navLinkActive), "aria-current": "page" }}
						>
							<Plus className="h-4 w-4" />
							Add storage
						</Link>
					)}
				</nav>

				<main className="min-w-0 flex-1">
					<Outlet />
				</main>
			</div>
		</div>
	);
}
