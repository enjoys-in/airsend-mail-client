import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cva, type VariantProps } from "class-variance-authority";
import { useIsMounted } from "@/app/v2/(version-2)/(home)/files/_hooks/useIsMounted";
import { cn } from "@/lib/utils";
import { useMemo } from "react";

const iconvVariants = cva("flex shrink-0 items-center justify-center rounded-full border border-border", {
	variants: {
		size: {
			default: "size-8",
			sm: "size-10",
			lg: "size-12",
			xl: "size-14",
			xxl: "size-16",
			xxxl: "size-[4.5rem]",
			xxxxl: "size-20",
			xxxxxl: "size-[5.5rem]",
			xxxxxxl: "size-24",
		},
	},
	defaultVariants: {
		size: "default",
	},
});

interface ProfileProps extends VariantProps<typeof iconvVariants> {
	className?: string;
	url: string | null;
	name: string;
}

const getInitials = (name?: string | null) => {
	if (!name) return "...";
	const parts = name.trim().split(/\s+/);
	if (parts.length === 0) return "...";

	const firstInitial = parts[0]?.[0] || "";
	const lastInitial = parts.length > 1 ? parts[parts.length - 1]?.[0] || "" : "";

	return (firstInitial + lastInitial).toUpperCase() || "...";
};

const Profile = ({ className, url, name, size }: ProfileProps) => {
	const isMounted = useIsMounted();
	const initials = useMemo(() => getInitials(name), [name]);

	// Don't render anything on the server to avoid hydration mismatch
	if (!isMounted) {
		return <div className={cn(iconvVariants({ size }), "animate-pulse bg-muted", className)} />;
	}

	return (
		<Avatar className={cn(iconvVariants({ size }), className)}>
			{url && <AvatarImage src={url} alt={name} />}
			<AvatarFallback className="rounded-[inherit] bg-primary/10 text-xs font-medium text-primary">
				{isMounted ? initials : "..."}
			</AvatarFallback>
		</Avatar>
	);
};

export default Profile;
