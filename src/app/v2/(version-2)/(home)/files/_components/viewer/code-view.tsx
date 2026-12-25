import { useEffect, useState } from "react";
import { extensionOf } from "@/app/v2/(version-2)/(home)/files/_lib/file-types";

// Text and code in the viewer: shown at once as plain text, then highlighted by shiki (already a dependency, loaded only
// here) when it knows the language. Shiki escapes the code it renders.

const LANGS: Record<string, string> = {
	js: "javascript",
	mjs: "javascript",
	cjs: "javascript",
	jsx: "jsx",
	ts: "typescript",
	tsx: "tsx",
	json: "json",
	jsonc: "jsonc",
	md: "markdown",
	markdown: "markdown",
	html: "html",
	htm: "html",
	css: "css",
	scss: "scss",
	less: "less",
	py: "python",
	rb: "ruby",
	go: "go",
	rs: "rust",
	java: "java",
	kt: "kotlin",
	swift: "swift",
	c: "c",
	h: "c",
	cc: "cpp",
	cpp: "cpp",
	hpp: "cpp",
	cs: "csharp",
	php: "php",
	sh: "bash",
	bash: "bash",
	zsh: "bash",
	ps1: "powershell",
	sql: "sql",
	yaml: "yaml",
	yml: "yaml",
	toml: "toml",
	ini: "ini",
	xml: "xml",
	vue: "vue",
	svelte: "svelte",
	dart: "dart",
	lua: "lua",
	graphql: "graphql",
	gql: "graphql",
	dockerfile: "docker",
	csv: "csv",
};

/** Plain text above this is not highlighted (it would block the page). */
const HIGHLIGHT_LIMIT = 300 * 1024;

export function CodeView({ name, text, truncated }: { name: string; text: string; truncated: boolean }) {
	const lang = LANGS[extensionOf(name)] ?? LANGS[name.toLowerCase()];
	const [html, setHtml] = useState<{ text: string; html: string } | null>(null);

	useEffect(() => {
		if (!lang || text.length > HIGHLIGHT_LIMIT) return;
		let live = true;
		import("shiki")
			.then(({ codeToHtml }) =>
				codeToHtml(text, { lang, themes: { light: "github-light", dark: "github-dark" }, defaultColor: false })
			)
			.then(out => live && setHtml({ text, html: out }))
			.catch(() => undefined); // an unknown language: plain text stays
		return () => {
			live = false;
		};
	}, [lang, text]);

	return (
		<div className="size-full overflow-auto bg-background text-foreground">
			{truncated && (
				<p className="sticky top-0 z-10 border-b border-border/60 bg-amber-500/10 px-4 py-1.5 text-xs text-amber-700 dark:text-amber-400">
					Showing the first 2 MB. Download the file to see all of it.
				</p>
			)}
			{html?.text === text ? (
				<div
					className="files-code min-w-fit p-4 text-[13px] leading-relaxed [&_pre]:!bg-transparent"
					// shiki's output: the code, escaped, in spans with colors
					dangerouslySetInnerHTML={{ __html: html.html }}
				/>
			) : (
				<pre className="min-w-fit whitespace-pre p-4 font-mono text-[13px] leading-relaxed">{text}</pre>
			)}
			<style>{`.files-code .shiki,.files-code .shiki span{color:var(--shiki-light)}.dark .files-code .shiki,.dark .files-code .shiki span{color:var(--shiki-dark)}`}</style>
		</div>
	);
}
