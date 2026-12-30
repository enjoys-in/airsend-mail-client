import { useSettingsStore } from "@/store/settings";
import { linkConfirm, openInNewTab } from "./link-confirm";

/**
 * "Confirm external link URLs" (settings.email_settings.confirmLinks): a click on a web link in a mail
 * asks before opening it. The setting is read at click time, so a change applies to open mails too.
 *
 * The question is the app's own dialog (components/mail/LinkConfirmDialog, mounted once in the v2 layout), not the
 * browser's confirm(): the link opens in a new tab and the mail stays open. Where no dialog is mounted, confirm().
 */

export function guardExternalLinks(doc: Document): void {
  doc.addEventListener("click", (event) => {
    if (!useSettingsStore.getState().settings?.email_settings?.confirmLinks) return;
    const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!link) return;
    let url: URL;
    try {
      url = new URL(link.href);
    } catch {
      return;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    event.preventDefault();
    if (linkConfirm.hosted()) {
      linkConfirm.ask({ href: url.href, text: link.textContent ?? "" });
      return;
    }
    if (window.confirm(`Open this link?\n\n${url.href}`)) openInNewTab(url.href);
  });
}
