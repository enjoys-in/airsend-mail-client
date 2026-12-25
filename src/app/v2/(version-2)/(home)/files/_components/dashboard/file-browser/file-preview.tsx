import { useDashboardSearch, useFilesNavigate } from "@/app/v2/(version-2)/(home)/files/_lib/files-nav";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export function FilePreview() {
	const navigate = useFilesNavigate();
	const searchParams = useDashboardSearch();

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
