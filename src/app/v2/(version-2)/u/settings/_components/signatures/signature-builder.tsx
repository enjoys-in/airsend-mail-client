"use client"

import React, { useMemo, useRef, useState } from "react"
import { Check, Copy, ImagePlus, PenLine, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import {
  buildSignatureHtml,
  buildSignatureText,
  emptySignatureBuilder,
  photoSrc,
  SIGNATURE_ACCENTS,
  SIGNATURE_FONTS,
  SIGNATURE_LAYOUTS,
  SOCIAL_NETWORKS,
  type PhotoShape,
  type SignatureBuilderData,
  type SignatureLayout,
} from "@/lib/mail/signature-builder"
import { cleanSignatureHtml } from "./signature-editor"
import { RawMailHtml } from "@/components/mail/raw-mail-html"

/** Longest side of an uploaded photo, in pixels: sharp at 2× in the signature, small in every mail. */
const PHOTO_PX = 192

/** An uploaded photo, cropped square and scaled down, as a JPEG data: URL (the API attaches it on send). */
async function photoDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const side = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = Math.min(PHOTO_PX, side)
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("No canvas")
  ctx.fillStyle = "#ffffff" // a transparent PNG gets a white background, not black
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL("image/jpeg", 0.86)
}

/** The builder's signature HTML, cleaned like anything else the editor takes. */
export const builtSignatureHtml = (data: SignatureBuilderData) => cleanSignatureHtml(buildSignatureHtml(data))

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2.5">
      <legend className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</legend>
      {children}
    </fieldset>
  )
}

function Field({ id, label, ...props }: { id: string; label: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <Input id={id} className="h-8 rounded-lg text-xs bg-background" {...props} />
    </div>
  )
}

/** A small sketch of each layout, for the picker. */
function LayoutSketch({ id, accent }: { id: SignatureLayout; accent: string }) {
  const line = (w: string, strong = false) => (
    <div className={cn("h-1 rounded-full", strong ? "" : "bg-muted-foreground/30")} style={{ width: w, background: strong ? accent : undefined }} />
  )
  const photo = <div className="size-5 shrink-0 rounded-full bg-muted-foreground/30" />
  if (id === "classic")
    return (
      <div className="flex items-center gap-1.5">
        {photo}
        <div className="h-7 w-0.5 rounded" style={{ background: accent }} />
        <div className="space-y-1">{line("28px", true)}{line("22px")}{line("26px")}</div>
      </div>
    )
  if (id === "stacked")
    return (
      <div className="space-y-1">
        <div className="flex items-center gap-1">{photo}<div className="space-y-1">{line("26px", true)}{line("20px")}</div></div>
        {line("40px")}
      </div>
    )
  if (id === "banner")
    return (
      <div className="space-y-1">
        <div className="flex items-center gap-1">{photo}{line("24px", true)}</div>
        <div className="h-2 w-12 rounded" style={{ background: accent }} />
      </div>
    )
  return <div className="space-y-1">{line("36px", true)}{line("44px")}{line("30px")}</div>
}

export function SignatureBuilder({
  value,
  seed,
  currentLine,
  onChange,
  onEditInRichText,
}: {
  /** The builder fields saved with the signature, if it was built here. */
  value?: SignatureBuilderData
  /** Fields to start a new one with (the account's address and name). */
  seed: Partial<SignatureBuilderData>
  /** The signature as saved now: tells whether it was changed in Rich Text since. */
  currentLine: string
  onChange: (html: string, data: SignatureBuilderData) => void
  onEditInRichText: () => void
}) {
  const [data, setData] = useState<SignatureBuilderData>(() => emptySignatureBuilder(value ?? seed))
  const [copied, setCopied] = useState<"html" | "text" | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const html = useMemo(() => builtSignatureHtml(data), [data])
  // Built here, then changed in Rich Text: a change here builds it again
  const [editedElsewhere] = useState(() => !!value && !!currentLine && currentLine !== builtSignatureHtml(value))

  const update = (patch: Partial<SignatureBuilderData>) => {
    const next = { ...data, ...patch }
    setData(next)
    onChange(builtSignatureHtml(next), next)
  }
  const setSocial = (id: string, url: string) => update({ socials: { ...data.socials, [id]: url } })

  const handlePhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
      toast.error("Choose a PNG, JPG, GIF or WebP image")
      return
    }
    try {
      update({ photo: await photoDataUrl(file) })
    } catch {
      toast.error("That image could not be read")
    }
  }

  const copy = async (kind: "html" | "text") => {
    try {
      if (kind === "text") {
        await navigator.clipboard.writeText(buildSignatureText(data))
      } else if (typeof ClipboardItem !== "undefined") {
        // As a signature for rich-text boxes (Gmail, Outlook), and as its code for anything else
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob([html], { type: "text/plain" }),
          }),
        ])
      } else {
        await navigator.clipboard.writeText(html)
      }
      setCopied(kind)
      setTimeout(() => setCopied(null), 1600)
    } catch {
      toast.error("Could not copy to the clipboard")
    }
  }

  const photoIsUpload = data.photo.startsWith("data:")
  const photoInvalid = !!data.photo.trim() && !photoSrc(data.photo)

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* ---- Fields ---- */}
      <div className="space-y-6">
        {editedElsewhere && (
          <p role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-400">
            This signature was changed in Rich Text. Changing anything here builds it again from these fields.
          </p>
        )}

        <Section title="Layout">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Layout">
            {SIGNATURE_LAYOUTS.map((l) => (
              <button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={data.layout === l.id}
                title={l.hint}
                onClick={() => update({ layout: l.id })}
                className={cn(
                  "flex flex-col items-start gap-2 rounded-xl border p-2.5 text-left transition-colors",
                  data.layout === l.id ? "border-primary bg-primary/5 ring-1 ring-primary/30" : "border-border/60 hover:border-border hover:bg-muted/30"
                )}
              >
                <div className="flex h-9 items-center"><LayoutSketch id={l.id} accent={data.accent} /></div>
                <span className="text-xs font-medium">{l.label}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section title="You">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Field id="sb-name" label="Full name" value={data.name} onChange={(e) => update({ name: e.target.value })} placeholder="Jordan Lee" />
            <Field id="sb-title" label="Job title" value={data.title} onChange={(e) => update({ title: e.target.value })} placeholder="Head of Sales" />
            <Field id="sb-company" label="Company" value={data.company} onChange={(e) => update({ company: e.target.value })} placeholder="Acme Inc." />
          </div>
        </Section>

        <Section title="Contact">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Field id="sb-email" label="Email" type="email" value={data.email} onChange={(e) => update({ email: e.target.value })} placeholder="you@company.com" />
            <Field id="sb-phone" label="Phone" type="tel" value={data.phone} onChange={(e) => update({ phone: e.target.value })} placeholder="+1 555 010 2000" />
            <Field id="sb-website" label="Website" value={data.website} onChange={(e) => update({ website: e.target.value })} placeholder="company.com" />
            <Field id="sb-address" label="Address (optional)" value={data.address} onChange={(e) => update({ address: e.target.value })} placeholder="12 Market St, City" />
          </div>
        </Section>

        {data.layout !== "compact" && (
          <Section title="Photo or logo">
            <div className="flex items-start gap-3">
              <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/60 bg-muted/40">
                {photoSrc(data.photo) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photoSrc(data.photo)!} alt="" className="size-full object-cover" />
                ) : (
                  <ImagePlus className="size-5 text-muted-foreground" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex gap-2">
                  <Input
                    aria-label="Image address"
                    value={photoIsUpload ? "" : data.photo}
                    onChange={(e) => update({ photo: e.target.value })}
                    placeholder={photoIsUpload ? "Uploaded image" : "https://… image address"}
                    className={cn("h-8 rounded-lg text-xs bg-background", photoInvalid && "border-destructive")}
                  />
                  <Button type="button" variant="outline" size="sm" className="h-8 shrink-0 rounded-lg text-xs" onClick={() => fileRef.current?.click()}>
                    Upload
                  </Button>
                  {data.photo && (
                    <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" aria-label="Remove photo" onClick={() => update({ photo: "" })}>
                      <X className="size-3.5" />
                    </Button>
                  )}
                  <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="hidden" onChange={handlePhoto} />
                </div>
                {photoInvalid && <p className="text-[11px] text-destructive">Use an https:// image address, or upload one.</p>}
                <div className="flex gap-1" role="radiogroup" aria-label="Photo shape">
                  {(["circle", "rounded", "square"] as PhotoShape[]).map((shape) => (
                    <button
                      key={shape}
                      type="button"
                      role="radio"
                      aria-checked={data.photoShape === shape}
                      onClick={() => update({ photoShape: shape })}
                      className={cn(
                        "rounded-md border px-2 py-0.5 text-[11px] capitalize",
                        data.photoShape === shape ? "border-primary bg-primary/10 text-foreground" : "border-border/60 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {shape}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Section>
        )}

        <Section title="Social links">
          <div className="grid gap-2.5 sm:grid-cols-2">
            {SOCIAL_NETWORKS.map((n) => (
              <Field key={n.id} id={`sb-${n.id}`} label={n.label} value={data.socials[n.id] ?? ""} onChange={(e) => setSocial(n.id, e.target.value)} placeholder={n.placeholder} />
            ))}
          </div>
        </Section>

        <Section title="Style">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1">
              <span className="text-xs">Color</span>
              <div className="flex items-center gap-1.5">
                {SIGNATURE_ACCENTS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Color ${c}`}
                    aria-pressed={data.accent === c}
                    onClick={() => update({ accent: c })}
                    className="flex size-6 items-center justify-center rounded-full ring-offset-2 ring-offset-background"
                    style={{ background: c, boxShadow: data.accent === c ? `0 0 0 2px ${c}` : undefined }}
                  >
                    {data.accent === c && <Check className="size-3 text-white" />}
                  </button>
                ))}
                <label className="relative flex size-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-border" title="Custom color">
                  <span className="text-[10px] text-muted-foreground">+</span>
                  <input
                    type="color"
                    aria-label="Custom color"
                    value={data.accent}
                    onChange={(e) => update({ accent: e.target.value })}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </label>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="sb-font" className="text-xs">Font</Label>
              <select
                id="sb-font"
                value={data.font}
                onChange={(e) => update({ font: e.target.value as SignatureBuilderData["font"] })}
                className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
              >
                {SIGNATURE_FONTS.map((f) => (
                  <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>
                ))}
              </select>
            </div>
          </div>
        </Section>

        <Section title="Extras">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Field id="sb-cta-label" label="Button text" value={data.ctaLabel} onChange={(e) => update({ ctaLabel: e.target.value })} placeholder="Book a call" />
            <Field id="sb-cta-url" label="Button link" value={data.ctaUrl} onChange={(e) => update({ ctaUrl: e.target.value })} placeholder="calendar.company.com/you" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="sb-disclaimer" className="text-xs">Disclaimer</Label>
            <Textarea
              id="sb-disclaimer"
              value={data.disclaimer}
              onChange={(e) => update({ disclaimer: e.target.value })}
              placeholder="This email and any attachments are confidential…"
              className="min-h-[60px] rounded-lg text-xs bg-background"
            />
          </div>
        </Section>
      </div>

      {/* ---- Preview ---- */}
      <div className="space-y-3 xl:sticky xl:top-4 xl:self-start">
        <div className="overflow-hidden rounded-xl border border-border/70 bg-white text-black shadow-xs">
          <div className="space-y-1 border-b border-gray-200 bg-gray-50 px-4 py-2.5 text-[11px] text-gray-500">
            <div><span className="inline-block w-12">To</span><span className="text-gray-800">someone@example.com</span></div>
            <div><span className="inline-block w-12">Subject</span><span className="text-gray-800">Quick follow-up</span></div>
          </div>
          <div className="space-y-3 px-4 py-4 text-[13px]">
            <p className="text-gray-700">Hi there,</p>
            <p className="text-gray-700">Thanks for your time today. I&apos;ll send the details tomorrow.</p>
            <div className="text-gray-400">--</div>
            {html ? (
              <RawMailHtml html={html} className="dark:p-0" />
            ) : (
              <p className="text-xs italic text-gray-400">Fill in your details to see the signature.</p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" className="h-8 gap-1.5 rounded-lg text-xs" disabled={!html} onClick={() => void copy("html")}>
            {copied === "html" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} Copy signature
          </Button>
          <Button type="button" size="sm" variant="outline" className="h-8 gap-1.5 rounded-lg text-xs" disabled={!html} onClick={() => void copy("text")}>
            {copied === "text" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} Copy as text
          </Button>
          <Button type="button" size="sm" variant="ghost" className="h-8 gap-1.5 rounded-lg text-xs" disabled={!html} onClick={onEditInRichText}>
            <PenLine className="size-3.5" /> Fine-tune in Rich Text
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Saved signatures are added to mail you write here. &quot;Copy signature&quot; pastes it into Gmail, Outlook or Apple Mail;
          use &quot;Copy as text&quot; for apps that take text only.
        </p>
      </div>
    </div>
  )
}
