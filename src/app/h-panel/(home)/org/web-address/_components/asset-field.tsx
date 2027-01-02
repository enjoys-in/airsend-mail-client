"use client"

/* eslint-disable @next/next/no-img-element -- previews of the organization's uploads, on the API's storage */
import * as React from "react"
import { ImageIcon, Loader2, Trash2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"
import { safeUrl } from "@/lib/branding/types"
import { cn } from "@/lib/utils"
import { ASSETS, assetProblem, type BrandingAssetKind } from "../_lib/types"

/** One branding image: preview, upload (checked here first: 2 MB, image types) and remove. The URL is saved with the form. */
export function AssetField({
    orgId,
    kind,
    value,
    onChange,
    dark,
}: {
    orgId: string
    kind: BrandingAssetKind
    value: string | null
    onChange: (url: string | null) => void
    /** Preview on a dark surface (the dark logo). */
    dark?: boolean
}) {
    const { toast } = useToast()
    const input = React.useRef<HTMLInputElement>(null)
    const [uploading, setUploading] = React.useState(false)
    const meta = ASSETS[kind]
    const src = safeUrl(value)

    const upload = async (file: File) => {
        const problem = assetProblem(kind, file)
        if (problem) {
            toast({ title: `Can't use ${file.name}`, description: problem, variant: "destructive" })
            return
        }
        setUploading(true)
        try {
            onChange(await API.adminUploadOrgBrandingAsset(orgId, kind, file))
        } catch (error: any) {
            toast({ title: "Upload failed", description: error?.response?.data?.message || error?.message, variant: "destructive" })
        } finally {
            setUploading(false)
        }
    }

    return (
        <div className="flex items-start gap-4">
            <div
                className={cn(
                    "flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/70",
                    kind === "banner" ? "h-16 w-28" : kind === "favicon" ? "h-16 w-16" : "h-16 w-28",
                    dark ? "bg-[#111116]" : "bg-[repeating-conic-gradient(hsl(var(--muted))_0%_25%,transparent_0%_50%)] bg-[length:12px_12px]"
                )}
            >
                {src ? (
                    <img src={src} alt="" className={cn("max-h-full max-w-full", kind === "banner" ? "h-full w-full object-cover" : "object-contain p-1.5")} />
                ) : (
                    <ImageIcon className="h-5 w-5 text-muted-foreground/60" />
                )}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-sm font-medium">{meta.label}</p>
                <p className="text-xs text-muted-foreground">{meta.hint}</p>
                <div className="flex flex-wrap gap-2 pt-0.5">
                    <input
                        ref={input}
                        type="file"
                        accept={meta.accept}
                        className="hidden"
                        onChange={(e) => {
                            const file = e.target.files?.[0]
                            e.target.value = ""
                            if (file) void upload(file)
                        }}
                    />
                    <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => input.current?.click()}>
                        {uploading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Upload className="mr-1.5 h-3.5 w-3.5" />}
                        {src ? "Replace" : "Upload"}
                    </Button>
                    {src && (
                        <Button type="button" variant="ghost" size="sm" disabled={uploading} onClick={() => onChange(null)}>
                            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                            Remove
                        </Button>
                    )}
                </div>
            </div>
        </div>
    )
}
