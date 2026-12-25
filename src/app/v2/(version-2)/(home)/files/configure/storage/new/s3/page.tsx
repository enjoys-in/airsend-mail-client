"use client";

import { FilesLink, useFilesNavigate, useFilesSearch } from "@/app/v2/(version-2)/(home)/files/_lib/files-nav";
import { ArrowLeft } from "lucide-react";

import { S3Icon } from "@/app/v2/(version-2)/(home)/files/_components/icons";
import { S3AccountForm } from "@/app/v2/(version-2)/(home)/files/_components/settings/s3-account-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DEFAULT_S3_SERVICE, S3_SERVICES, getS3Service, isS3ServiceId, type S3ServiceId } from "@/app/v2/(version-2)/(home)/files/_lib/s3-services";
import { cn } from "@/lib/utils";

export default function ConnectS3() {
	const { service } = useFilesSearch();
	const serviceId: S3ServiceId = isS3ServiceId(service) ? service : DEFAULT_S3_SERVICE;
	const selected = getS3Service(serviceId);
	const navigate = useFilesNavigate();

	return (
		<div className="space-y-6">
			<div className="space-y-1">
				<FilesLink
					to="/configure/storage/new"
					className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
				>
					<ArrowLeft className="h-3.5 w-3.5" />
					All storage types
				</FilesLink>
				<h2 className="flex items-center gap-2 text-xl font-semibold">
					<S3Icon className="h-6 w-6" />
					Connect {selected.label}
				</h2>
				<p className="text-muted-foreground text-sm">Enter the credentials of a bucket you own. They are stored encrypted.</p>
			</div>

			<div className="flex flex-wrap gap-2" role="tablist" aria-label="S3-compatible service">
				{S3_SERVICES.map(item => (
					<FilesLink
						key={item.id}
						to="/configure/storage/new/s3"
						search={{ service: item.id }}
						replace
						role="tab"
						aria-selected={item.id === selected.id}
						className={cn(
							"rounded-full border px-3 py-1 text-xs font-medium transition-colors",
							item.id === selected.id ? "bg-primary text-primary-foreground border-transparent" : "hover:bg-accent"
						)}
					>
						{item.label}
					</FilesLink>
				))}
			</div>

			<Card className="rounded-xl border-border/60 shadow-none">
				<CardHeader>
					<CardTitle className="text-base font-semibold">{selected.label}</CardTitle>
					<CardDescription>{selected.description}</CardDescription>
				</CardHeader>
				<CardContent>
					{/* The form moves on to the new storage's files itself once the bucket is connected. */}
					<S3AccountForm
						key={selected.id}
						service={selected}
						onSuccess={() => undefined}
						onCancel={() => navigate({ to: "/configure/storage/new" })}
					/>
				</CardContent>
			</Card>
		</div>
	);
}
