import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

export function SettingsHeader() {
	const navigate = useNavigate();

	const handleBack = () => {
		navigate({ to: ".." });
	};

	return (
		<header className="flex h-12 shrink-0 items-center border-b border-border/40 bg-background px-3 md:px-4">
			<div className="flex items-center gap-2">
				<Button variant="ghost" size="icon" className="size-8 rounded-lg" onClick={handleBack}>
					<ArrowLeft className="h-4 w-4" />
					<span className="sr-only">Back</span>
				</Button>

				<div className="ml-2">
					<h1 className="text-sm font-semibold leading-tight">Settings</h1>
					<p className="text-muted-foreground text-xs">Manage your account settings and preferences</p>
				</div>
			</div>
		</header>
	);
}
