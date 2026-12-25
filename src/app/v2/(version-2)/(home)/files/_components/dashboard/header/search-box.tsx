import { useRef, useState, type FormEvent } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowLeft, Clock, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { forgetRecentSearches, readRecentSearches, rememberSearch } from "@/app/v2/(version-2)/(home)/files/_hooks/useDriveViews";
import type { DashboardSearch } from "@/app/v2/(version-2)/(home)/files/_lib/views";

/**
 * Search in the Files header: names across the whole storage (the service's search), with the type and date filters
 * on the results. Recent searches are kept on this device. Phones get a search button that opens the box over the
 * header.
 */
export function SearchBox() {
	const search = useSearch({ from: "/_protected/dashboard/$providerSlug/$accountId" }) as DashboardSearch;
	const navigate = useNavigate({ from: "/dashboard/$providerSlug/$accountId" });
	const onSearch = search.view === "search";
	const [text, setText] = useState(onSearch ? (search.q ?? "") : "");
	const [focused, setFocused] = useState(false);
	const [expanded, setExpanded] = useState(false);
	const [recent, setRecent] = useState<string[]>([]);
	const input = useRef<HTMLInputElement>(null);

	const run = (q: string) => {
		const value = q.trim();
		rememberSearch(value);
		setText(value);
		setFocused(false);
		input.current?.blur();
		void navigate({
			search: {
				view: "search",
				q: value || undefined,
				// The filters stay while the text changes.
				stype: onSearch ? search.stype : undefined,
				mod: onSearch ? search.mod : undefined,
				owner: onSearch ? search.owner : undefined,
			},
		});
	};
	const submit = (e: FormEvent) => {
		e.preventDefault();
		run(text);
	};
	const clear = () => {
		setText("");
		if (onSearch) void navigate({ search: { view: "search", stype: search.stype, mod: search.mod, owner: search.owner } });
		input.current?.focus();
	};
	const close = () => {
		setExpanded(false);
		setFocused(false);
	};

	const showRecent = focused && !text && recent.length > 0;

	return (
		<>
			<Button
				variant="ghost"
				size="icon"
				className="size-8 shrink-0 md:hidden"
				onClick={() => {
					setExpanded(true);
					requestAnimationFrame(() => input.current?.focus());
				}}
				aria-label="Search files"
			>
				<Search className="size-4" />
			</Button>
			<form
				role="search"
				onSubmit={submit}
				className={cn(
					"relative items-center",
					expanded ? "absolute inset-x-0 top-0 z-30 flex h-12 gap-1 bg-background px-2" : "hidden w-56 md:flex lg:w-72"
				)}
			>
				{expanded && (
					<Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" onClick={close} aria-label="Close search">
						<ArrowLeft className="size-4" />
					</Button>
				)}
				<div className="relative flex-1">
					<Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
					<input
						ref={input}
						type="search"
						value={text}
						onChange={e => setText(e.target.value)}
						onFocus={() => {
							setRecent(readRecentSearches());
							setFocused(true);
						}}
						onBlur={() => setTimeout(() => setFocused(false), 150)}
						onKeyDown={e => {
							if (e.key === "Escape") {
								if (text) setText("");
								else close();
							}
						}}
						placeholder="Search in this storage"
						aria-label="Search files"
						className="h-8 w-full rounded-lg border border-border/60 bg-muted/40 pl-8 pr-8 text-[13px] outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary/50 focus:bg-background [&::-webkit-search-cancel-button]:hidden"
					/>
					{text && (
						<button
							type="button"
							onClick={clear}
							className="absolute right-1.5 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground"
							aria-label="Clear search"
						>
							<X className="size-3.5" />
						</button>
					)}
					{showRecent && (
						<div className="absolute left-0 right-0 top-9 z-40 rounded-xl border border-border/50 bg-popover/95 p-1.5 shadow-xl backdrop-blur-xl">
							<div className="flex items-center justify-between px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
								Recent searches
								<button
									type="button"
									className="normal-case tracking-normal hover:text-foreground"
									onMouseDown={e => e.preventDefault()}
									onClick={() => {
										forgetRecentSearches();
										setRecent([]);
									}}
								>
									Clear
								</button>
							</div>
							<ul>
								{recent.map(q => (
									<li key={q}>
										<button
											type="button"
											onMouseDown={e => e.preventDefault()}
											onClick={() => run(q)}
											className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-accent"
										>
											<Clock className="size-3.5 shrink-0 text-muted-foreground" />
											<span className="truncate">{q}</span>
										</button>
									</li>
								))}
							</ul>
						</div>
					)}
				</div>
			</form>
		</>
	);
}
