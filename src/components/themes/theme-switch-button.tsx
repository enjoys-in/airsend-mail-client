"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Light / dark switch for the app's headers (the desktop header's actions, the phone mail header). Flips the theme on
 * screen: "system" resolves to what it shows. In the app it replaces the floating ModeToggle in the bottom-left corner.
 */
export function ThemeSwitchButton({ className }: { className?: string }) {
    const { resolvedTheme, setTheme } = useTheme();
    // The theme is known only in the browser: no icon until mounted, so the server render matches
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => setMounted(true), []);
    const dark = resolvedTheme === "dark";
    const label = dark ? "Light theme" : "Dark theme";

    return (
        <Tooltip delayDuration={100}>
            <TooltipTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={mounted ? label : "Switch theme"}
                    onClick={() => setTheme(dark ? "light" : "dark")}
                    className={cn(
                        "h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors duration-150",
                        className,
                    )}
                >
                    {mounted && (dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />)}
                </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">{mounted ? label : "Switch theme"}</TooltipContent>
        </Tooltip>
    );
}
