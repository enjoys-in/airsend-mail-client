"use client"

/* eslint-disable @next/next/no-img-element -- the organization's favicon, on the API's storage */
import * as React from "react"
import { Lock, Moon, Sun } from "lucide-react"
import { Panel } from "@/components/h-panel/kit"
import { LoginScreen, type LoginBrand } from "@/components/branded-login/branded-login"
import { LoginForm } from "@/app/v2/(version-2)/_components/auth/login-form"
import { safeUrl } from "@/lib/branding/types"
import { cn } from "@/lib/utils"

/**
 * The sign-in page as people will see it, from the unsaved form: the same screen and form the real login renders
 * (components/branded-login + the v2 LoginForm in preview mode, which signs nobody in), light or dark.
 */
export function LoginPreview({ brand, hostname }: { brand: LoginBrand; hostname: string | null }) {
    const [mode, setMode] = React.useState<"light" | "dark">("light")
    const favicon = safeUrl(brand.branding.favicon_url)
    const tabTitle = `Sign in · ${brand.orgName || "Webmail"}`

    return (
        <Panel className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-border/70 px-4 py-2.5">
                <h2 className="text-sm font-medium">Preview</h2>
                <div role="radiogroup" aria-label="Preview theme" className="inline-flex rounded-md border border-border/70 p-0.5">
                    {(["light", "dark"] as const).map((m) => (
                        <button
                            key={m}
                            type="button"
                            role="radio"
                            aria-checked={mode === m}
                            onClick={() => setMode(m)}
                            className={cn(
                                "inline-flex items-center gap-1 rounded px-2 py-1 text-xs transition-colors",
                                mode === m ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
                            )}
                        >
                            {m === "light" ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
                            {m === "light" ? "Light" : "Dark"}
                        </button>
                    ))}
                </div>
            </div>

            {/* A browser tab and address bar: the favicon and title show there */}
            <div className="border-b border-border/70 bg-muted/40 px-3 pt-2">
                <div className="flex w-fit max-w-full items-center gap-2 rounded-t-md border border-b-0 border-border/70 bg-background px-3 py-1.5 text-xs">
                    {favicon ? <img src={favicon} alt="" className="h-3.5 w-3.5 object-contain" /> : <span className="h-3.5 w-3.5 rounded-sm bg-muted" />}
                    <span className="truncate">{tabTitle}</span>
                </div>
            </div>
            <div className="flex items-center gap-1.5 border-b border-border/70 bg-background px-3 py-1.5 text-xs text-muted-foreground">
                <Lock className="h-3 w-3" />
                <span className="truncate font-mono">https://{hostname || "webmail.yourcompany.com"}/v2</span>
            </div>

            <div className="relative h-[620px] overflow-y-auto">
                <LoginScreen brand={brand} mode={mode} contained>
                    <React.Suspense fallback={null}>
                        <LoginForm brand={brand} mode={mode} preview />
                    </React.Suspense>
                </LoginScreen>
            </div>
        </Panel>
    )
}
