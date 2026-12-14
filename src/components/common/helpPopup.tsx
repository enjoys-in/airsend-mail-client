"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { X, HelpCircle } from "lucide-react";

const HelpPopup = () => {
    const [isVisible, setIsVisible] = useState(false);

    const removeSplashScreen = () => {
        const splashElement = document.getElementById('splash');
        if (splashElement) {
            splashElement.style.display = 'none';
        }
        setIsVisible(false);
    };

    const handleDismiss = () => {
        setIsVisible(false);
    };

    useEffect(() => {
        const isSplashActive = () => {
            const splashElement = document.getElementById('splash');
            if (!splashElement) return false;
            const style = window.getComputedStyle(splashElement);
            return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
        };

        let watcher: ReturnType<typeof setInterval> | undefined;
        const timer = setTimeout(() => {
            if (!isSplashActive()) return;
            setIsVisible(true);
            watcher = setInterval(() => {
                if (!isSplashActive()) {
                    setIsVisible(false);
                    if (watcher) clearInterval(watcher);
                }
            }, 500);
        }, 2500);

        return () => {
            clearTimeout(timer);
            if (watcher) clearInterval(watcher);
        };
    }, []);
    if (!isVisible) return null;

    return (
        <div className="fixed bottom-4 right-4 z-[100000] animate-in slide-in-from-bottom-2 duration-300">
            <div className="bg-zinc-900/95 border border-zinc-700 text-zinc-100 backdrop-blur-sm rounded-lg shadow-2xl p-4 max-w-xs">
                <div className="flex items-start gap-3">
                    <HelpCircle className="h-5 w-5 text-blue-400 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                        <div className="flex items-start justify-between gap-2">
                            <div className="text-sm text-zinc-100 mb-3">
                                If you are able to see only splash screen with logo, please click below
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleDismiss}
                                className="h-6 w-8 p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                            >
                                <X className="h-4 w-4" />
                            </Button>
                        </div>
                        <Button
                            onClick={removeSplashScreen}
                            size="sm"
                            className="w-full"
                        >
                            Remove Splash Screen
                        </Button>
                    </div>
                </div>
            <p className="text-xs text-zinc-400 mt-2">Sorry for the inconvenience. we're working on it as we dont have any FE team</p>
            </div>
        </div>
    );
};

export default HelpPopup;