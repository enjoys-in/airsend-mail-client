import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ArrowLeft, ChevronsUpDown } from "lucide-react";
import Link from "next/link";
import { useSession } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import Profile from "@/app/v2/(version-2)/(home)/files/_components/user-profile";
import { useAirsendAvatar } from "@/app/v2/(version-2)/(home)/files/_lib/airsend-avatar";
import { cn } from "@/lib/utils";
import { MENU_CONTENT, MENU_ITEM, MENU_SEPARATOR } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser/menu-styles";

/** The signed-in user (from the files session), with the way back to the mailbox. */
export default function UserAccount() {
	const { data: session, isPending } = useSession();

	const userName = session?.user?.name;
	const userEmail = session?.user?.email;
	// The AirSend profile picture (Files keeps none of its own), else the session's image.
	const userImage = useAirsendAvatar(session?.user?.email, session?.user?.image);

	return (
		<div className="border-t border-border/40 p-2">
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<button
						type="button"
						className="flex w-full items-center gap-2 rounded-lg p-1.5 text-left transition-colors hover:bg-accent/50 data-[state=open]:bg-accent"
					>
						{isPending ? (
							<>
								<div className="size-8 shrink-0 animate-pulse rounded-lg bg-muted" />
								<span className="text-sm text-muted-foreground">Loading...</span>
							</>
						) : (
							<>
								<Profile url={userImage || null} name={userName || ""} size="default" className="rounded-lg" />
								<span className="flex min-w-0 flex-1 flex-col">
									<span className="truncate text-sm font-medium text-foreground">{userName}</span>
									<span className="truncate text-xs text-muted-foreground">{userEmail}</span>
								</span>
							</>
						)}
						<ChevronsUpDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
					</button>
				</DropdownMenuTrigger>
				<DropdownMenuContent className={cn(MENU_CONTENT, "w-56")} align="start" side="top" sideOffset={8}>
					<div className="px-2.5 py-1.5">
						<p className="truncate text-sm font-medium">{userName}</p>
						<p className="truncate text-xs text-muted-foreground">{userEmail}</p>
					</div>
					<DropdownMenuSeparator className={MENU_SEPARATOR} />

					{/* AirSend owns sign-in and sign-out; this just returns to the mailbox. */}
					<DropdownMenuItem asChild className={MENU_ITEM}>
						<Link href="/v2/u/mail">
							<ArrowLeft />
							<span>Back to AirSend</span>
						</Link>
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}
