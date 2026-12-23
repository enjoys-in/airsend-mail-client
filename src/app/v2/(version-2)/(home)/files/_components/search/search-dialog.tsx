import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/app/v2/(version-2)/(home)/files/_components/ui/dialog";
import { FileText, Filter, Folder, Loader2, Search, Tag } from "lucide-react";
import { Card, CardContent } from "@/app/v2/(version-2)/(home)/files/_components/ui/card";
import { Button } from "@/app/v2/(version-2)/(home)/files/_components/ui/button";
import { Input } from "@/app/v2/(version-2)/(home)/files/_components/ui/input";
import { Badge } from "@/app/v2/(version-2)/(home)/files/_components/ui/badge";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { useTags } from "@/app/v2/(version-2)/(home)/files/_hooks/useTags";
import { formatFileSize, type File as DriveFile } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { KeyboardEvent } from "react";
import { useEffect, useMemo, useState } from "react";

interface SearchDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export function SearchDialog({ open, onOpenChange }: SearchDialogProps) {
	const { clientPromise, providerId, providerSlug, accountId } = useAccountProvider();
	const { tags: availableTags, addTagsToFile } = useTags();
	const queryClient = useQueryClient();
	const navigate = useNavigate();

	const [query, setQuery] = useState("");
	const [selectedFile, setSelectedFile] = useState<string | null>(null);
	const [extractedKeywords, setExtractedKeywords] = useState<string[]>([]);
	const [hasSearched, setHasSearched] = useState(false);
	const [liveFiles, setLiveFiles] = useState<DriveFile[]>([]);
	const [isFetching, setIsFetching] = useState(false);

	// Gather all real files loaded in React Query cache for the active drive, plus root fetch on open if needed
	useEffect(() => {
		if (!open || !providerId || !accountId) return;
		let cancelled = false;

		const collectCached = (): DriveFile[] => {
			const queries = queryClient.getQueriesData<DriveFile[]>({
				queryKey: ["files", providerId, accountId],
			});
			const byId = new Map<string, DriveFile>();
			for (const [, list] of queries) {
				if (!Array.isArray(list)) continue;
				for (const item of list) {
					if (item?.id) byId.set(item.id, item);
				}
			}
			return Array.from(byId.values());
		};

		const cached = collectCached();
		setLiveFiles(cached);

		if (cached.length === 0) {
			setIsFetching(true);
			void clientPromise
				.then(async (client) => {
					const response = await client.api.files.$get({
						query: {
							parentId: "root",
							pageSize: "100",
							pageToken: "",
							returnedValues: "id,name,size,mimeType,modifiedTime,tags,parentId",
						},
					});
					if (!response.ok || cancelled) return;
					const data = (await response.json()) as DriveFile[];
					if (!cancelled && Array.isArray(data)) {
						setLiveFiles(data);
					}
				})
				.catch(() => {})
				.finally(() => {
					if (!cancelled) setIsFetching(false);
				});
		}

		return () => {
			cancelled = true;
		};
	}, [open, providerId, accountId, clientPromise, queryClient]);

	const searchResults = useMemo(() => {
		const trimmed = query.trim().toLowerCase();
		if (!trimmed) return [] as DriveFile[];
		const keywords = trimmed.split(/\s+/).filter(Boolean);
		return liveFiles.filter((file) => {
			const tagNames = (file.tags ?? []).map((t) => t.name).join(" ");
			const haystack = `${file.name} ${file.mimeType ?? ""} ${tagNames}`.toLowerCase();
			return keywords.every((kw) => haystack.includes(kw));
		});
	}, [query, liveFiles]);

	const handleSearch = (searchQuery?: string) => {
		const queryToSearch = (searchQuery ?? query).trim();
		if (!queryToSearch) {
			setExtractedKeywords([]);
			setHasSearched(false);
			return;
		}
		setExtractedKeywords(queryToSearch.toLowerCase().split(/\s+/).filter((word) => word.length > 1));
		setHasSearched(true);
	};

	const handleKeyPress = (e: KeyboardEvent) => {
		if (e.key === "Enter") {
			handleSearch();
		}
	};

	const toggleFileSelection = (file: DriveFile) => {
		setSelectedFile((prev) => (prev === file.id ? null : file.id));
	};

	const openFolder = (file: DriveFile) => {
		if (!providerSlug || !accountId) return;
		const isFolder = file.mimeType === "application/vnd.google-apps.folder" || file.mimeType === "inode/directory";
		const targetFolderId = isFolder ? file.id : file.parentId || "root";
		void navigate({
			to: "/dashboard/$providerSlug/$accountId",
			params: { providerSlug, accountId },
			search: targetFolderId && targetFolderId !== "root" ? { folderId: targetFolderId } : undefined,
		});
		onOpenChange(false);
	};

	const handleAddRealTag = (tagId: string) => {
		if (!selectedFile) return;
		addTagsToFile({ fileId: selectedFile, tagIds: [tagId] });
	};

	const getFileIcon = (mimeType?: string) => {
		if (mimeType === "application/vnd.google-apps.folder" || mimeType === "inode/directory") {
			return <Folder className="h-4 w-4 text-blue-500" />;
		}
		if (mimeType?.includes("spreadsheet") || mimeType?.includes("excel") || mimeType?.includes("csv")) {
			return <FileText className="h-4 w-4 text-green-500" />;
		}
		if (mimeType?.includes("presentation") || mimeType?.includes("powerpoint")) {
			return <FileText className="h-4 w-4 text-orange-500" />;
		}
		return <FileText className="h-4 w-4 text-muted-foreground" />;
	};

	const handleOpenChange = (newOpen: boolean) => {
		if (!newOpen) {
			setQuery("");
			setSelectedFile(null);
			setExtractedKeywords([]);
			setHasSearched(false);
		}
		onOpenChange(newOpen);
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent className="flex h-[90vh] max-h-[90vh] flex-col p-0 sm:max-w-[850px] lg:max-w-4xl">
				<DialogHeader className="border-b p-6">
					<div className="flex items-center justify-between">
						<div>
							<DialogTitle className="flex items-center gap-2">
								<Search className="h-5 w-5 text-blue-500" />
								Search Files
							</DialogTitle>
							<DialogDescription className="mt-1">
								Search through your real drive files, folders, and tags
							</DialogDescription>
						</div>
					</div>
				</DialogHeader>

				{/* Search Controls */}
				<div className="flex-shrink-0 space-y-2 p-4">
					<div className="flex gap-2">
						<div className="relative flex-1">
							<Search className="text-muted-foreground absolute top-3 left-3 h-4 w-4" />
							<Input
								placeholder="Search files, folders, MIME types, or tags..."
								value={query}
								onChange={(e) => {
									setQuery(e.target.value);
									setHasSearched(Boolean(e.target.value.trim()));
								}}
								onKeyDown={handleKeyPress}
								className="pl-10"
								autoFocus
							/>
						</div>
						<Button onClick={() => handleSearch()} disabled={!query.trim()}>
							<Search className="mr-2 h-4 w-4" />
							Search
						</Button>
					</div>

					{/* Keywords */}
					{extractedKeywords.length > 0 && (
						<div className="mt-2">
							<div className="flex items-center gap-2">
								<Filter className="text-primary h-4 w-4" />
								<span className="text-sm font-medium">Search terms:</span>
							</div>
							<div className="mt-1 flex flex-wrap gap-1">
								{extractedKeywords.map((keyword, index) => (
									<Badge key={index} variant="secondary" className="text-xs">
										{keyword}
									</Badge>
								))}
							</div>
						</div>
					)}
				</div>

				{/* Results */}
				<div className="flex min-h-0 flex-1 flex-col overflow-hidden px-6">
					{isFetching ? (
						<div className="flex flex-1 items-center justify-center py-12 text-center text-muted-foreground gap-2">
							<Loader2 className="h-5 w-5 animate-spin" />
							<span className="text-sm">Loading drive files...</span>
						</div>
					) : searchResults.length > 0 ? (
						<div className="flex h-full flex-col">
							<div className="flex flex-shrink-0 items-center justify-between border-b py-3">
								<h3 className="text-lg font-semibold">
									Found {searchResults.length} result{searchResults.length !== 1 ? "s" : ""}
								</h3>
								{selectedFile && (
									<Button
										size="sm"
										variant="outline"
										onClick={() => {
											const match = searchResults.find((f) => f.id === selectedFile);
											if (match) openFolder(match);
										}}
									>
										Open location
									</Button>
								)}
							</div>

							<div className="flex-1 overflow-y-auto px-1 py-4">
								<div className="grid gap-4">
									{searchResults.map((file) => {
										const isFolder =
											file.mimeType === "application/vnd.google-apps.folder" ||
											file.mimeType === "inode/directory";
										const modifiedLabel = file.modifiedTime
											? new Date(file.modifiedTime).toLocaleDateString()
											: "—";

										return (
											<Card
												key={file.id}
												className={`hover:bg-accent/80 cursor-pointer border-0 transition-colors ${
													selectedFile === file.id ? "ring-primary bg-accent/90 ring-2" : ""
												}`}
												onClick={() => toggleFileSelection(file)}
												onDoubleClick={() => openFolder(file)}
											>
												<CardContent className="p-4">
													<div className="flex items-start justify-between">
														<div className="flex flex-1 items-center gap-3 min-w-0">
															{getFileIcon(file.mimeType)}
															<div className="min-w-0 flex-1">
																<h4 className="truncate font-medium">{file.name}</h4>
																<div className="text-muted-foreground flex items-center gap-2 text-sm">
																	<span>{modifiedLabel}</span>
																	<span>•</span>
																	<span>{isFolder ? "Folder" : formatFileSize(Number(file.size ?? 0))}</span>
																</div>
															</div>
														</div>
														<div className="ml-4 flex flex-wrap gap-1">
															{(file.tags ?? []).map((tag) => (
																<Badge key={tag.id} variant="secondary" className="text-xs">
																	{tag.name}
																</Badge>
															))}
														</div>
													</div>
												</CardContent>
											</Card>
										);
									})}
								</div>
							</div>
						</div>
					) : query.trim() && hasSearched ? (
						<div className="flex flex-1 items-center justify-center py-12 text-center">
							<div className="text-muted-foreground">
								<Search className="mx-auto mb-4 h-12 w-12 opacity-50" />
								<p className="mb-2 text-lg">No results found</p>
								<p className="text-sm">Try different keywords or check your spelling</p>
							</div>
						</div>
					) : (
						<div className="flex flex-1 items-center justify-center py-12 text-center">
							<div className="text-muted-foreground">
								<Search className="mx-auto mb-4 h-12 w-12 opacity-50" />
								<p className="mb-2 text-lg">Start searching</p>
								<p className="text-sm">
									{liveFiles.length > 0
										? `Searching across ${liveFiles.length} loaded items in your drive`
										: "Enter keywords to search files in your active drive"}
								</p>
							</div>
						</div>
					)}
				</div>

				{/* Tag actions using real organization tags */}
				{searchResults.length > 0 && availableTags && availableTags.length > 0 && (
					<div className="flex-shrink-0 border-t p-6">
						<div className="mb-2 flex items-center gap-2">
							<Tag className="text-primary h-4 w-4" />
							<span className="text-sm font-medium">Add tag to selected file:</span>
						</div>
						<div className="flex flex-wrap gap-2">
							{availableTags.slice(0, 6).map((tag) => (
								<Button
									key={tag.id}
									variant="outline"
									size="sm"
									onClick={() => handleAddRealTag(tag.id)}
									disabled={!selectedFile}
								>
									{tag.name}
								</Button>
							))}
						</div>
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}
