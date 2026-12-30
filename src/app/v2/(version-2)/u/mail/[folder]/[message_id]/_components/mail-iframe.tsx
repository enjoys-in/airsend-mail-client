"use client";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";

import { fixNonReadableColors, template } from "@/lib/email-utils";

import { cn } from "@/lib/utils";
import { toast } from "sonner";

import { DynamicIframe } from "./dynamic-iframe";
import { useMailRenderSettings } from "@/store/mails/mail-render-settings";
import { useSettingsStore } from "@/store/settings";
import { guardExternalLinks } from "@/lib/mail/confirm-links";
import { useAppSelector } from "@/store/hooks";
import { useSettingsPersist } from "@/hooks/use-settings-persist";
import { isTrustedImageSender, readTrustedImageSenders, withTrustedImageSender } from "@/lib/mail/trusted-images";

/** `sender`: the From address, for "Allow images from this sender" (email_privacy.trusted_image_senders). */
export function MailIframe({ html, sender }: { html: string; sender?: string }) {
  const {
    renderStyle,
    renderMode,
    cspViolation,
    setCspViolation,
    imagesEnabled,
    setImagesEnabled,
  } = useMailRenderSettings();

  // "Always show images" (Settings → Email privacy) loads remote images without asking
  const autoShowImages = useSettingsStore((s) => s.settings?.email_privacy?.autoShowImages ?? false);
  // Senders the user always loads images from
  const privacy = useSettingsStore((s) => s.settings?.email_privacy);
  const trusted = useMemo(() => readTrustedImageSenders(privacy?.trusted_image_senders), [privacy]);
  const senderTrusted = isTrustedImageSender(trusted, sender);
  const showImages = imagesEnabled || autoShowImages || senderTrusted;
  const accountEmail = useAppSelector((s) => s.accounts.currAccount?.email);
  const { save } = useSettingsPersist(accountEmail);
  const trustSender = async () => {
    if (!sender || !privacy) return;
    await save("email_privacy", { ...privacy, trusted_image_senders: withTrustedImageSender(trusted, sender) });
    toast.success(`Images from ${sender} will always load`);
  };

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(400);

  const iframeDoc = useMemo(
    () => template(html, showImages),
    [html, showImages]
  );

  /**
   * The frame is as tall as the mail, so the page scrolls it and the frame never shows a scrollbar of its own.
   * <body> with its margins and whatever overflows it; not the document's scrollHeight, which never reports less
   * than the frame's own height, so the frame could grow but never shrink back.
   */
  const calculateAndSetHeight = useCallback(() => {
    const doc = iframeRef.current?.contentWindow?.document;
    if (!doc?.body) return;
    const body = doc.body;
    const style = doc.defaultView?.getComputedStyle(body);
    const margins = style ? parseFloat(style.marginTop) + parseFloat(style.marginBottom) : 0;
    const content = Math.max(
      body.scrollHeight + margins,
      body.getBoundingClientRect().height + margins,
    );
    setHeight((current) => (Math.abs(current - Math.ceil(content)) > 1 ? Math.ceil(content) : current));
  }, []);

  useEffect(() => {
    const frame = iframeRef.current;
    if (!frame) return;
    const url = URL.createObjectURL(
      new Blob([iframeDoc], { type: "text/html" })
    );
    frame.src = url;
    // Follows the mail as it grows or shrinks after loading: remote images and the web font arriving, a quote
    // opened, the reading pane made wider or narrower
    let observer: ResizeObserver | null = null;
    let frameRequest = 0;
    const remeasure = () => {
      cancelAnimationFrame(frameRequest);
      frameRequest = requestAnimationFrame(calculateAndSetHeight);
    };
    frame.onload = () => {
      const win = frame.contentWindow;
      const doc = win?.document;
      if (!win || !doc?.body) return;
      fixNonReadableColors(doc.body);
      guardExternalLinks(doc);
      calculateAndSetHeight();
      // The frame's own ResizeObserver: its document's elements
      const Observer = (win as unknown as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver ?? ResizeObserver;
      observer?.disconnect();
      observer = new Observer(remeasure);
      observer.observe(doc.documentElement);
      observer.observe(doc.body);
      // An image that loads (or fails) late changes the height before any resize is reported on some browsers
      doc.addEventListener("load", remeasure, true);
      doc.addEventListener("error", remeasure, true);
      doc.addEventListener("toggle", remeasure, true);
      void doc.fonts?.ready.then(remeasure);
    };

    return () => {
      observer?.disconnect();
      cancelAnimationFrame(frameRequest);
      frame.onload = null;
      URL.revokeObjectURL(url);
    };
  }, [iframeDoc, calculateAndSetHeight]);

  useEffect(() => {
    if (iframeRef.current?.contentWindow?.document.body) {
      const body = iframeRef.current.contentWindow.document.body;
      body.style.backgroundColor =
        renderStyle === "dark" ? "rgb(10, 10, 10)" : "rgb(245, 245, 245)";
      requestAnimationFrame(() => {
        fixNonReadableColors(body);
      });
    }
  }, [renderStyle]);

  useEffect(() => {
    const ctrl = new AbortController();
    window.addEventListener(
      "message",
      (event) => {
        if (event.data.type === "csp-violation") {
          setCspViolation(true);
        }
      },
      { signal: ctrl.signal }
    );
    return () => ctrl.abort();
  }, []);
  return (
    <>
      {cspViolation && !showImages && (
        <div className="flex items-center justify-start bg-amber-500 p-2 text-sm text-amber-900">
          <p>Hidden Images</p>
          <button
            onClick={() => setImagesEnabled(!imagesEnabled)}
            className="ml-2 cursor-pointer underline"
          >
            {imagesEnabled ? "Disable Images" : "Enable Images"}
          </button>
          {sender && (
            <button onClick={() => void trustSender()} className="ml-2 cursor-pointer underline">
              Allow images from this sender
            </button>
          )}
        </div>
      )}

      {renderMode === "iframe" ? (
        <iframe
          height={height}
          scrolling="no"
          ref={iframeRef}
          className={cn(
            "w-full flex-1 overflow-hidden transition-opacity duration-200"
          )}
          title="Email Content"
          // allow-scripts is safe, because the CSP will prevent scripts from running that don't have our unique nonce.
          sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-scripts"
          style={{
            width: "100%",
            overflow: "hidden",
          }}
        />
      ) : (
        <DynamicIframe
          html={html}
          className={cn(
            "w-full flex-1 overflow-hidden transition-opacity duration-200"
          )}
        />
      )}
    </>
  );
}
