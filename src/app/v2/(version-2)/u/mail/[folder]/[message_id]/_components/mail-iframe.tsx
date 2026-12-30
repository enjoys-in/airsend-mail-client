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

  const calculateAndSetHeight = useCallback(() => {
    if (!iframeRef.current?.contentWindow?.document.body) return;

    const body = iframeRef.current.contentWindow.document.body;
    const boundingRectHeight = body.getBoundingClientRect().height;
    const scrollHeight = body.scrollHeight;

    // Use the larger of the two values to ensure all content is visible
    setHeight(Math.max(boundingRectHeight, scrollHeight));
  }, [iframeRef, setHeight]);

  useEffect(() => {
    if (!iframeRef.current) return;
    const url = URL.createObjectURL(
      new Blob([iframeDoc], { type: "text/html" })
    );
    iframeRef.current.src = url;
    const handler = async () => {
      if (iframeRef.current?.contentWindow?.document.body) {
        calculateAndSetHeight();
        fixNonReadableColors(iframeRef.current.contentWindow.document.body);
        guardExternalLinks(iframeRef.current.contentWindow.document);
      }
      setTimeout(calculateAndSetHeight, 500);
    };
    iframeRef.current.onload = handler;

    return () => {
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
          onClick={calculateAndSetHeight}
          height={height}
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
