"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { usePathname } from "next/navigation";
import { MoonIcon, SunIcon } from "@radix-ui/react-icons";

import { Button } from "@/components/ui/button";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
    TooltipProvider
} from "@/components/ui/tooltip";

export function ModeToggle() {
    const { setTheme, theme } = useTheme();
    // In the app the switch is in the headers (ThemeSwitchButton); this floating one is for the other pages
    const pathname = usePathname() ?? "";
    if (pathname.startsWith("/v2")) return null;
    return (
        <TooltipProvider disableHoverableContent >
            <Tooltip delayDuration={100}>
                <TooltipTrigger asChild>
                    <Button

                        aria-label="Switch Theme"
                        className="fixed bottom-[calc(var(--mobile-nav-h,0px)+1rem)] left-4 w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center hover:bg-primary/90 transition-colors shadow-lg"

                        variant="outline"
                        size="icon"
                        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                    >
                        <SunIcon className="w-[1.2rem] h-[1.2rem] rotate-90 scale-0 transition-transform ease-in-out duration-500 dark:rotate-0 dark:scale-100 dark:hover:text-zinc-600" />
                        <MoonIcon className="absolute w-[1.2rem] h-[1.2rem] rotate-0 scale-1000 transition-transform ease-in-out duration-500 dark:-rotate-90 dark:scale-0" />
                        <span className="sr-only">Switch Theme</span>
                    </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Switch Theme</TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}