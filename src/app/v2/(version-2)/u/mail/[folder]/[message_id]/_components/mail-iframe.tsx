"use client";
/**
 * A mail's body, as imap-web shows it (lib/mail/render):
 *
 * - Cleaned first (DOMPurify): no scripts, forms, frames, meta refresh. The frame runs no script at all (sandbox
 *   without allow-scripts) and its content policy loads nothing from the network but images, when allowed.
 * - On a light canvas, or a dark one in the app's colors that darkens the mail's white panels too; a button on the
 *   mail flips it, for that mail. Text a dark canvas makes hard to read is fixed (fixNonReadableColors).
 * - As tall as the mail (no scrollbar of its own, it follows images, quotes and the pane's width), and a newsletter
 *   wider than the pane is shrunk to fit, as phone mail apps do.
 * - Remote images hidden until "Show images", "Allow images from this sender" (email_privacy.trusted_image_senders)
 *   or Settings' "Auto-load remote images".
 * - Plain addresses and links in the text are clickable; links ask first when Settings says so (confirm-links).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { Image as ImageIcon, Moon, Sun } from "lucide-react";
import { toast } from "sonner";

import { fixNonReadableColors } from "@/lib/email-utils";
import { useSettingsStore } from "@/store/settings";
import { guardExternalLinks } from "@/lib/mail/confirm-links";
import { useAppSelector } from "@/store/hooks";
import { useSettingsPersist } from "@/hooks/use-settings-persist";
import { isTrustedImageSender, readTrustedImageSenders, withTrustedImageSender } from "@/lib/mail/trusted-images";
import { sanitizeMailHtml } from "@/lib/mail/render/sanitize-mail";
import { LIGHT_CANVAS, mailFrameDoc, type MailCanvas } from "@/lib/mail/render/mail-frame-doc";
import { linkifyEmailDom } from "@/lib/mail/render/linkify";

/** The app's own color for a CSS variable of globals.css ("H S% L%"), or the fallback. */
function appColor(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value ? `hsl(${value})` : fallback;
}

/** The dark canvas: the app's background and text, so a mail sits in the theme the user chose. */
function darkCanvas(): MailCanvas {
  return {
    dark: true,
    bg: appColor("--background", "#18191a"),
    text: appColor("--foreground", "#f3f3f2"),
    link: appColor("--primary", "#5ca3ff"),
    quote: appColor("--border", "#3a3b3c"),
  };
}

/** `sender`: the From address, for "Allow images from this sender". */
export function MailIframe({ html, sender }: { html: string; sender?: string }) {
  const { resolvedTheme } = useTheme();
  const appDark = resolvedTheme === "dark";
  // The theme's colors change with Settings, Appearance: read again then
  const appearance = useSettingsStore((s) => s.settings?.personalization?.appearance);
  // This mail on the other canvas than the app's
  const [flipped, setFlipped] = useState(false);
  const dark = flipped ? !appDark : appDark;
  const canvas = useMemo<MailCanvas>(
    () => (dark ? darkCanvas() : { ...LIGHT_CANVAS, dark: false }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dark, resolvedTheme, appearance],
  );

  // Remote images: shown when asked for this mail, for this sender, or always (Settings)
  const autoShowImages = useSettingsStore((s) => s.settings?.email_privacy?.autoShowImages ?? false);
  const privacy = useSettingsStore((s) => s.settings?.email_privacy);
  const trusted = useMemo(() => readTrustedImageSenders(privacy?.trusted_image_senders), [privacy]);
  const [imagesAsked, setImagesAsked] = useState(false);
  const showImages = imagesAsked || autoShowImages || isTrustedImageSender(trusted, sender);
  const accountEmail = useAppSelector((s) => s.accounts.currAccount?.email);
  const { save } = useSettingsPersist(accountEmail);
  const trustSender = async () => {
    if (!sender || !privacy) return;
    await save("email_privacy", { ...privacy, trusted_image_senders: withTrustedImageSender(trusted, sender) });
    toast.success(`Images from ${sender} will always load`);
  };

  const mail = useMemo(() => sanitizeMailHtml(html, { allowRemoteImages: showImages }), [html, showImages]);
  const srcDoc = useMemo(
    () => mailFrameDoc({ html: mail.html, css: mail.css, canvas, allowRemoteImages: showImages }),
    [mail, canvas, showImages],
  );

  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const frame = iframeRef.current;
    if (!frame) return;
    let observer: ResizeObserver | null = null;
    let lastHeight = 0;
    let request = 0;
    const timers: number[] = [];

    /** As tall as the mail: #as-email-root (a zoomed one by its box), plus the body's padding. */
    const updateHeight = () => {
      const doc = frame.contentDocument;
      const root = doc?.getElementById("as-email-root");
      if (!doc || !root) return;
      const box = root.getBoundingClientRect().height;
      const measured = root.style.zoom ? box : Math.max(root.scrollHeight, box);
      const next = Math.max(Math.ceil(measured + 32), 60);
      if (Math.abs(next - lastHeight) >= 2) {
        lastHeight = next;
        frame.style.height = `${next}px`;
      }
    };
    /** A newsletter laid out wider than the pane (often 600px): shrunk to the frame's width. */
    const fitWidth = () => {
      const root = frame.contentDocument?.getElementById("as-email-root");
      if (!root) return;
      root.style.zoom = "";
      const available = root.clientWidth;
      const natural = root.scrollWidth;
      if (available > 0 && natural > available + 1) root.style.zoom = String(Math.max(available / natural, 0.25));
    };
    const relayout = () => {
      cancelAnimationFrame(request);
      request = requestAnimationFrame(() => {
        fitWidth();
        updateHeight();
      });
    };

    const onLoad = () => {
      const doc = frame.contentDocument;
      const root = doc?.getElementById("as-email-root");
      if (!doc || !root) return;
      lastHeight = 0;
      linkifyEmailDom(doc);
      guardExternalLinks(doc);
      // On the dark canvas, text the mail colored for white is made readable
      if (canvas.dark) fixNonReadableColors(root);
      fitWidth();
      updateHeight();
      observer?.disconnect();
      observer = new ResizeObserver(updateHeight);
      observer.observe(root);
      // Late images and opened quotes change the layout
      doc.addEventListener("load", relayout, true);
      doc.addEventListener("error", relayout, true);
      doc.addEventListener("toggle", relayout, true);
      timers.push(window.setTimeout(relayout, 120), window.setTimeout(relayout, 450));
    };

    frame.addEventListener("load", onLoad);
    // The pane can change width without the window resizing (split view, sidebars)
    let width = frame.clientWidth;
    const frameObserver = new ResizeObserver(() => {
      if (frame.clientWidth === width) return;
      width = frame.clientWidth;
      relayout();
    });
    frameObserver.observe(frame);
    if (frame.contentDocument?.readyState === "complete" && frame.contentDocument.getElementById("as-email-root")) onLoad();

    return () => {
      frame.removeEventListener("load", onLoad);
      frameObserver.disconnect();
      observer?.disconnect();
      cancelAnimationFrame(request);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [srcDoc, canvas.dark]);

  return (
    <>
      {mail.blockedImages > 0 && !showImages && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border/60 bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <ImageIcon className="size-3.5" />
            Images are hidden to protect your privacy.
          </span>
          <button type="button" onClick={() => setImagesAsked(true)} className="font-medium text-foreground underline-offset-2 hover:underline">
            Show images
          </button>
          {sender && (
            <button type="button" onClick={() => void trustSender()} className="font-medium text-foreground underline-offset-2 hover:underline">
              Always show from {sender}
            </button>
          )}
        </div>
      )}

      <div className="group relative w-full min-w-0" style={{ backgroundColor: canvas.bg }}>
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          title={dark ? "View on a light background" : "View on a dark background"}
          className="absolute right-3 top-2 z-10 flex items-center gap-1 rounded border border-border bg-background/90 px-2 py-0.5 text-[11px] text-muted-foreground opacity-60 shadow-sm transition-opacity hover:opacity-100"
        >
          {dark ? <Sun className="size-3" /> : <Moon className="size-3" />}
          {dark ? "Light" : "Dark"}
        </button>
        {/* allow-same-origin without allow-scripts: no script runs in the mail, and the app can still measure it */}
        <iframe
          ref={iframeRef}
          title="Email content"
          srcDoc={srcDoc}
          scrolling="no"
          sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          className="block min-h-[60px] w-full border-0"
          style={{ backgroundColor: canvas.bg }}
        />
      </div>
    </>
  );
}
