"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/store/hooks";
import { useSettingsStore } from "@/store/settings";
import { useSettingsPersist } from "@/hooks/use-settings-persist";
import { DEFAULT_APPEARANCE, chosenNow, readAppearance } from "@/lib/themes/appearance";

/**
 * Light / dark switch for the app's headers (the desktop header's actions, the phone mail header). Flips the theme on
 * screen and saves it with the account (personalization.appearance.mode; Settings, Appearance has the other modes and
 * the color themes), so every browser and the desktop app follow. In the app it replaces the floating ModeToggle.
 */
export function ThemeSwitchButton({ className }: { className?: string }) {
    const { resolvedTheme, setTheme } = useTheme();
    const email = useAppSelector((s) => s.accounts.currAccount?.email);
    const personalization = useSettingsStore((s) => s.settings?.personalization);
    const { saveMultiple } = useSettingsPersist(email);
    const flip = () => {
        const mode = dark ? "light" : "dark";
        setTheme(mode);
        if (!email) return;
        // Saved even before the settings have loaded (it was only flipped on screen then, and a refresh brought the
        // old look back), and stamped so it wins over an older look saved after it
        const base = (personalization ?? {}) as NonNullable<typeof personalization>;
        const appearance = chosenNow({ ...(readAppearance(base.appearance) ?? DEFAULT_APPEARANCE), mode });
        const next = { ...base, appearance, theme: mode } as NonNullable<typeof personalization>;
        void saveMultiple({ "settings.personalization": next }, { personalization: next });
    };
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
                    onClick={flip}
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
