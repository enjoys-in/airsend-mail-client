import { useNavigate, useSearch } from "@tanstack/react-router";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export function FilePreview() {
	const navigate = useNavigate({ from: "/dashboard/$providerSlug/$accountId" });
	const searchParams = useSearch({ from: "/_protected/dashboard/$providerSlug/$accountId" });

	const handleClose = () => {
		const { id, ...restSearchParams } = searchParams;
		navigate({
			search: restSearchParams,
			replace: true,
		});
	};

	return (
		<Sheet open={!!searchParams.id} onOpenChange={open => !open && handleClose()}>
			<SheetContent>
				<SheetHeader>
					<SheetTitle>Preview</SheetTitle>
					<SheetDescription>File preview is being revamped. Please check back later.</SheetDescription>
				</SheetHeader>
			</SheetContent>
		</Sheet>
	);
}
