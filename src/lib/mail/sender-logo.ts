/**
 * The picture of a sender's domain in the mail list: its favicon, else its BIMI logo, else null (the caller shows
 * initials). Each domain is looked up once per page load.
 */

/** The domain of "Name <a@b.com>", "<a@b.com>" or "a@b.com"; null when there is none. */
export function senderDomain(from: string | null | undefined): string | null {
  const text = from ?? "";
  const address = /<([^<>]*)>[^<>]*$/.exec(text)?.[1] ?? text;
  const domain = /@([^\s@<>"',;:/?#%]+)[^@]*$/.exec(address)?.[1]?.toLowerCase().replace(/\.+$/, "");
  return domain && /^[^.]+(\.[^.]+)+$/.test(domain) ? domain : null;
}

/** Google answers 404 for a missing icon, but with a 16x16 globe the browser shows like any image. */
export const isRealFavicon = (width: number): boolean => width > 16;

interface DnsAnswer {
  Answer?: { type?: number; data?: string }[];
}

/** The logo URL of a BIMI record (dns.google JSON); null when there is no record or it names no https logo. */
export function bimiLogoUrl(answer: DnsAnswer | null | undefined): string | null {
  for (const { data } of answer?.Answer ?? []) {
    // a long TXT record comes as several quoted strings, to be joined
    const record = (data ?? "").replace(/"\s+"/g, "").replace(/"/g, "").trim();
    if (!/^v=BIMI1\b/i.test(record)) continue;
    const logo = /(?:^|;)\s*l=([^;]*)/i.exec(record)?.[1].trim();
    if (logo && /^https:\/\/[^\s]+$/i.test(logo)) return logo;
  }
  return null;
}

/** The image's width once loaded; 0 when it fails. */
function loadImage(src: string): Promise<{ ok: boolean; width: number }> {
  return new Promise((resolve) => {
    const image = new Image();
    image.referrerPolicy = "no-referrer";
    image.onload = () => resolve({ ok: true, width: image.naturalWidth });
    image.onerror = () => resolve({ ok: false, width: 0 });
    image.src = src;
  });
}

async function findLogo(domain: string): Promise<string | null> {
  const favicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
  const icon = await loadImage(favicon);
  if (icon.ok && isRealFavicon(icon.width)) return favicon;
  try {
    const response = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(`default._bimi.${domain}`)}&type=TXT`);
    const logo = response.ok ? bimiLogoUrl(await response.json()) : null;
    return logo && (await loadImage(logo)).ok ? logo : null;
  } catch {
    return null;
  }
}

const logos = new Map<string, Promise<string | null>>();

/** The logo URL of a domain (already loaded, so it shows at once), or null. Never rejects. */
export function senderLogo(domain: string): Promise<string | null> {
  let logo = logos.get(domain);
  if (!logo) {
    logo = findLogo(domain);
    logos.set(domain, logo);
  }
  return logo;
}
