import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Profile from "@/app/v2/(version-2)/(home)/files/_components/user-profile";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useAirsendAvatar } from "@/app/v2/(version-2)/(home)/files/_lib/airsend-avatar";

interface ProfileSectionProps {
	name: string;
	email: string;
	previewUrl: string | null;
}

// The name, email and avatar belong to the AirSend account, so they are shown here but edited in AirSend.
export function ProfileSection({ name, email, previewUrl }: ProfileSectionProps) {
	const avatarUrl = useAirsendAvatar(email, previewUrl);
	return (
		<Card id="profile" className="rounded-xl border-border/60 shadow-none">
			<CardHeader>
				<CardTitle className="text-base font-semibold">Profile Information</CardTitle>
				<CardDescription>Your profile is managed by AirSend</CardDescription>
			</CardHeader>
			<CardContent className="space-y-6">
				<div className="flex items-center gap-6">
					<Profile url={avatarUrl} name={name} size="xxxxxxl" />

					<div className="flex-1 space-y-4">
						<div className="space-y-2">
							<Label htmlFor="name">Full Name</Label>
							<Input id="name" value={name} readOnly disabled />
						</div>
						<div className="space-y-2">
							<Label htmlFor="email">Email</Label>
							<Input id="email" type="email" value={email} readOnly disabled />
						</div>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}
