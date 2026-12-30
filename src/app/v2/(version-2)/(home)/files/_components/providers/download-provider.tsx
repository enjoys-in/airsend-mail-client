import { createContext, useContext, useState, useCallback, useRef, type ReactNode } from "react";
import { DownloadProgress } from "../common/download-progress";

interface DownloadState {
	id: string;
	fileName: string;
	progress: number;
	isDownloading: boolean;
	error?: string;
	/** A second line, e.g. "12 of 340 files · 45 MB" while a ZIP is made. */
	detail?: string;
}

interface DownloadContextType {
	downloads: DownloadState[];
	/** `onCancel`: what Cancel stops (a ZIP being made); without it, Cancel only hides the card. */
	startDownload: (id: string, fileName: string, options?: { onCancel?: () => void }) => void;
	updateProgress: (id: string, progress: number, detail?: string) => void;
	completeDownload: (id: string) => void;
	errorDownload: (id: string, error: string) => void;
	cancelDownload: (id: string) => void;
}

const DownloadContext = createContext<DownloadContextType | undefined>(undefined);

export function DownloadProvider({ children }: { children: ReactNode }) {
	const [downloads, setDownloads] = useState<DownloadState[]>([]);
	const cancels = useRef(new Map<string, () => void>());

	const startDownload = useCallback((id: string, fileName: string, options?: { onCancel?: () => void }) => {
		if (options?.onCancel) cancels.current.set(id, options.onCancel);
		else cancels.current.delete(id);
		setDownloads(prev => [...prev.filter(d => d.id !== id), { id, fileName, progress: 0, isDownloading: true }]);
	}, []);

	const updateProgress = useCallback((id: string, progress: number, detail?: string) => {
		setDownloads(prev => prev.map(d => (d.id === id ? { ...d, progress, ...(detail !== undefined ? { detail } : {}) } : d)));
	}, []);

	const completeDownload = useCallback((id: string) => {
		cancels.current.delete(id);
		setDownloads(prev => prev.map(d => (d.id === id ? { ...d, progress: 100, isDownloading: false } : d)));

		// Remove completed download after a delay
		const timeout = setTimeout(() => {
			setDownloads(prev => prev.filter(d => d.id !== id));
		}, 2000);

		return () => clearTimeout(timeout);
	}, []);

	const errorDownload = useCallback((id: string, error: string) => {
		cancels.current.delete(id);
		setDownloads(prev => prev.map(d => (d.id === id ? { ...d, error, isDownloading: false } : d)));

		setTimeout(() => {
			setDownloads(prev => prev.filter(d => d.id !== id));
		}, 5000);
	}, []);

	const cancelDownload = useCallback((id: string) => {
		const cancel = cancels.current.get(id);
		cancels.current.delete(id);
		cancel?.();
		setDownloads(prev => prev.filter(d => d.id !== id));
	}, []);

	return (
		<DownloadContext.Provider
			value={{
				downloads,
				startDownload,
				updateProgress,
				completeDownload,
				errorDownload,
				cancelDownload,
			}}
		>
			{children}

			{downloads.map((download, index) => (
				<DownloadProgress
					key={download.id}
					isDownloading={download.isDownloading}
					progress={download.progress}
					fileName={download.fileName}
					detail={download.detail}
					error={download.error}
					onCancel={() => cancelDownload(download.id)}
					style={{
						position: "fixed",
						right: "1rem",
						// Above the support chat launcher in the bottom-right corner
						bottom: `calc(5.5rem + ${index * 8}rem)`,
						zIndex: 50,
					}}
				/>
			))}
		</DownloadContext.Provider>
	);
}

export function useDownloadContext() {
	const context = useContext(DownloadContext);
	if (context === undefined) {
		throw new Error("useDownloadContext must be used within a DownloadProvider");
	}
	return context;
}
