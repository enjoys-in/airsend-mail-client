"use client"
import { useEffect, useState } from 'react'
import { LogoImage } from '../logo-image';

interface CustomWidgetProps {
    /** Hold the splash screen until `ready` becomes true (used on `/v2` while `/api/v1/profile` loads). */
    waitForReady?: boolean;
    ready?: boolean;
    failed?: boolean;
    onRetry?: () => void;
}

const CustomWidget = ({ waitForReady = false, ready = false, failed = false, onRetry }: CustomWidgetProps) => {
    const [visible, setVisible] = useState(true);
    const [fadingOut, setFadingOut] = useState(false);

    useEffect(() => {
        if (waitForReady) {
            if (!ready) return;
            setFadingOut(true);
            const fadeTimer = setTimeout(() => setVisible(false), 250);
            return () => clearTimeout(fadeTimer);
        }

        let timer: ReturnType<typeof setTimeout> | undefined;
        const handleLoad = () => {
            setFadingOut(true);
            timer = setTimeout(() => setVisible(false), 250);
        };

        if (document.readyState === "complete") {
            timer = setTimeout(handleLoad, 500);
        } else {
            const onLoad = () => {
                timer = setTimeout(handleLoad, 1500);
            };
            window.addEventListener("load", onLoad);
            return () => {
                window.removeEventListener("load", onLoad);
                if (timer) clearTimeout(timer);
            };
        }

        return () => {
            if (timer) clearTimeout(timer);
        };
    }, [waitForReady, ready]);

    if (!visible) return null;

    return (
        <div
            id="splash"
            className={`fixed top-0 left-0 w-full h-full flex flex-col items-center justify-center gap-6 bg-black z-[99999] transition-opacity duration-300 dark:bg-black ${fadingOut ? "opacity-0 pointer-events-none" : "opacity-100"}`}
        >
            <LogoImage w={500} />
            {waitForReady && failed ? (
                <div className="flex flex-col items-center gap-3 text-center px-4">
                    <p className="text-sm text-zinc-400">Taking longer than expected to load your profile.</p>
                    <div className="flex items-center gap-2">
                        {onRetry ? (
                            <button
                                type="button"
                                onClick={onRetry}
                                className="rounded-md bg-white px-4 py-1.5 text-xs font-medium text-black hover:bg-zinc-200 transition"
                            >
                                Retry
                            </button>
                        ) : null}
                        <button
                            type="button"
                            onClick={() => setVisible(false)}
                            className="rounded-md border border-zinc-700 px-4 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-900 transition"
                        >
                            Continue
                        </button>
                    </div>
                </div>
            ) : waitForReady ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-700 border-t-white" />
            ) : null}
        </div>
    )
}

export default CustomWidget
