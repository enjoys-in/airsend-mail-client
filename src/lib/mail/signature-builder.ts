// ============================================================================
// Signature builder: a signature made from a few fields and a layout, written as
// table-based HTML with inline styles (what Gmail, Outlook and Apple Mail show
// alike). No DOM here: the settings page calls it, and so does its test.
// A photo may be an image address or an uploaded data: URL; the API moves data:
// images to inline parts on send (EmbeddedImages.ts).
// ============================================================================

export type SignatureLayout = "classic" | "stacked" | "banner" | "compact";
export type SignatureFont = "Arial" | "Helvetica" | "Verdana" | "Tahoma" | "Trebuchet MS" | "Georgia";
export type PhotoShape = "circle" | "rounded" | "square";
export type SocialNetwork = "linkedin" | "x" | "facebook" | "instagram" | "github" | "youtube";

export interface SignatureBuilderData {
  layout: SignatureLayout;
  name: string;
  title: string;
  company: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  /** Image address (https) or data:image URL; "" for none. */
  photo: string;
  photoShape: PhotoShape;
  socials: Partial<Record<SocialNetwork, string>>;
  /** #rrggbb */
  accent: string;
  font: SignatureFont;
  ctaLabel: string;
  ctaUrl: string;
  disclaimer: string;
}

export const SIGNATURE_LAYOUTS: { id: SignatureLayout; label: string; hint: string }[] = [
  { id: "classic", label: "Classic", hint: "Photo beside your details" },
  { id: "stacked", label: "Stacked", hint: "Name on top, details in a line" },
  { id: "banner", label: "Banner", hint: "Contact details in a colored strip" },
  { id: "compact", label: "Compact", hint: "Text only, no photo" },
];

export const SIGNATURE_FONTS: SignatureFont[] = ["Arial", "Helvetica", "Verdana", "Tahoma", "Trebuchet MS", "Georgia"];

export const SIGNATURE_ACCENTS = ["#2563eb", "#0f766e", "#7c3aed", "#db2777", "#ea580c", "#111827"];

export const SOCIAL_NETWORKS: { id: SocialNetwork; label: string; badge: string; placeholder: string }[] = [
  { id: "linkedin", label: "LinkedIn", badge: "in", placeholder: "linkedin.com/in/you" },
  { id: "x", label: "X", badge: "X", placeholder: "x.com/you" },
  { id: "facebook", label: "Facebook", badge: "f", placeholder: "facebook.com/you" },
  { id: "instagram", label: "Instagram", badge: "IG", placeholder: "instagram.com/you" },
  { id: "github", label: "GitHub", badge: "GH", placeholder: "github.com/you" },
  { id: "youtube", label: "YouTube", badge: "YT", placeholder: "youtube.com/@you" },
];

export function emptySignatureBuilder(seed: Partial<SignatureBuilderData> = {}): SignatureBuilderData {
  return {
    layout: "classic",
    name: "",
    title: "",
    company: "",
    email: "",
    phone: "",
    website: "",
    address: "",
    photo: "",
    photoShape: "circle",
    socials: {},
    accent: SIGNATURE_ACCENTS[0],
    font: "Arial",
    ctaLabel: "",
    ctaUrl: "",
    disclaimer: "",
    ...seed,
  };
}

// ─── Values made safe ───

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** A web address as a link target: https:// added when no scheme; anything but http(s) refused. */
export function webUrl(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  if (/\s/.test(v)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v.replace(/^\/+/, "")}`;
  try {
    const url = new URL(withScheme);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || !url.hostname.includes(".")) return null;
    return withScheme;
  } catch {
    return null;
  }
}

/** "example.com/page" for showing an address. */
const shownUrl = (url: string) => url.replace(/^https?:\/\//i, "").replace(/\/$/, "");

const PHOTO_DATA_URL = /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i;

/** The photo when it is an image address or an uploaded image; else null. */
export function photoSrc(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  if (PHOTO_DATA_URL.test(v)) return v;
  const url = webUrl(v);
  return url && /^https:/i.test(url) ? url : null;
}

const hexColor = (value: string) => (/^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim() : SIGNATURE_ACCENTS[0]);

const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

const emailOk = (email: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email.trim());

const fontStack = (font: SignatureFont) =>
  font === "Georgia" ? "Georgia,'Times New Roman',serif" : `${font === "Trebuchet MS" ? "'Trebuchet MS'" : font},Helvetica,Arial,sans-serif`;

// ─── Pieces ───

interface Ctx {
  d: SignatureBuilderData;
  accent: string;
  font: string;
}

const MUTED = "#6b7280";
const TEXT = "#111827";

function nameBlock({ d, accent }: Ctx, align: "left" | "center" = "left"): string {
  const name = d.name.trim();
  const role = [d.title.trim(), d.company.trim()].filter(Boolean).map(esc).join(` <span style="color:${MUTED};">|</span> `);
  let out = "";
  if (name) out += `<div style="font-size:16px;font-weight:bold;color:${accent};line-height:1.3;text-align:${align};">${esc(name)}</div>`;
  if (role) out += `<div style="font-size:13px;color:${TEXT};line-height:1.4;text-align:${align};">${role}</div>`;
  return out;
}

/** Contact lines: [label, html] pairs, only the filled ones. */
function contactItems({ d }: Ctx, color: string): string[] {
  const items: string[] = [];
  const link = (href: string, text: string) => `<a href="${esc(href)}" style="color:${color};text-decoration:none;">${esc(text)}</a>`;
  if (d.phone.trim()) items.push(link(telHref(d.phone), d.phone.trim()));
  if (emailOk(d.email)) items.push(link(`mailto:${d.email.trim()}`, d.email.trim()));
  const site = webUrl(d.website);
  if (site) items.push(link(site, shownUrl(site)));
  if (d.address.trim()) items.push(`<span style="color:${color};">${esc(d.address.trim())}</span>`);
  return items;
}

function socialBadges({ d, accent, font }: Ctx, color = "#ffffff", background = accent): string {
  const links = SOCIAL_NETWORKS.map((n) => {
    const url = webUrl(d.socials[n.id] ?? "");
    if (!url) return "";
    return (
      `<a href="${esc(url)}" title="${n.label}" style="display:inline-block;width:24px;height:24px;line-height:24px;margin:0 4px 0 0;` +
      `border-radius:5px;background:${background};color:${color};text-align:center;font-family:${font};font-size:11px;font-weight:bold;text-decoration:none;">${n.badge}</a>`
    );
  }).filter(Boolean);
  return links.length ? `<div style="padding-top:8px;">${links.join("")}</div>` : "";
}

function photoImg({ d }: Ctx, size: number): string {
  const src = photoSrc(d.photo);
  if (!src) return "";
  const radius = d.photoShape === "circle" ? "50%" : d.photoShape === "rounded" ? "10px" : "0";
  return `<img src="${esc(src)}" alt="${esc(d.name.trim() || "Photo")}" width="${size}" height="${size}" style="display:block;width:${size}px;height:${size}px;border-radius:${radius};object-fit:cover;border:0;">`;
}

function ctaButton({ d, accent, font }: Ctx): string {
  const url = webUrl(d.ctaUrl);
  const label = d.ctaLabel.trim();
  if (!url || !label) return "";
  return (
    `<table cellpadding="0" cellspacing="0" border="0" role="presentation" style="margin-top:10px;border-collapse:separate;"><tr>` +
    `<td style="background:${accent};border-radius:6px;">` +
    `<a href="${esc(url)}" style="display:inline-block;padding:7px 14px;font-family:${font};font-size:12px;font-weight:bold;color:#ffffff;text-decoration:none;">${esc(label)}</a>` +
    `</td></tr></table>`
  );
}

function disclaimer({ d, font }: Ctx): string {
  const text = d.disclaimer.trim();
  if (!text) return "";
  return `<div style="max-width:480px;margin-top:12px;font-family:${font};font-size:10px;line-height:1.4;color:#9ca3af;">${esc(text).replace(/\r?\n/g, "<br>")}</div>`;
}

const table = (font: string, inner: string) =>
  `<table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;font-family:${font};font-size:13px;color:${TEXT};">${inner}</table>`;

// ─── Layouts ───

function classic(c: Ctx): string {
  const photo = photoImg(c, 84);
  const contacts = contactItems(c, TEXT).map((i) => `<div style="font-size:12px;line-height:1.6;">${i}</div>`).join("");
  const details = nameBlock(c) + (contacts ? `<div style="padding-top:6px;">${contacts}</div>` : "") + socialBadges(c) + ctaButton(c);
  const photoCell = photo ? `<td valign="top" style="padding:0 14px 0 0;">${photo}</td>` : "";
  const bar = `<td style="width:3px;background:${c.accent};font-size:0;line-height:0;">&nbsp;</td>`;
  return table(c.font, `<tr>${photoCell}${bar}<td valign="top" style="padding:0 0 0 14px;">${details}</td></tr>`);
}

function stacked(c: Ctx): string {
  const photo = photoImg(c, 64);
  const contacts = contactItems(c, MUTED).join(` <span style="color:#d1d5db;">&nbsp;|&nbsp;</span> `);
  const head = photo
    ? `<table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;"><tr><td valign="middle" style="padding:0 12px 0 0;">${photo}</td><td valign="middle">${nameBlock(c)}</td></tr></table>`
    : nameBlock(c);
  const rule = `<div style="border-top:2px solid ${c.accent};width:56px;margin:8px 0;font-size:0;line-height:0;">&nbsp;</div>`;
  const body = (contacts ? `<div style="font-size:12px;line-height:1.6;">${contacts}</div>` : "") + socialBadges(c) + ctaButton(c);
  return table(c.font, `<tr><td>${head}${rule}${body}</td></tr>`);
}

function banner(c: Ctx): string {
  const photo = photoImg(c, 56);
  const head = photo
    ? `<table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;"><tr><td valign="middle" style="padding:0 12px 0 0;">${photo}</td><td valign="middle">${nameBlock(c)}</td></tr></table>`
    : nameBlock(c);
  const contacts = contactItems(c, "#ffffff").join(`<span style="color:#ffffff;opacity:0.6;">&nbsp;&nbsp;•&nbsp;&nbsp;</span>`);
  const socials = socialBadges(c, c.accent, "#ffffff");
  const strip =
    contacts || socials
      ? `<tr><td style="background:${c.accent};border-radius:6px;padding:8px 12px;font-size:12px;line-height:1.6;color:#ffffff;">${contacts}${socials ? socials.replace("padding-top:8px;", contacts ? "padding-top:6px;" : "padding-top:0;") : ""}</td></tr>`
      : "";
  return table(c.font, `<tr><td style="padding:0 0 8px 0;">${head}</td></tr>${strip}${ctaButton(c) ? `<tr><td>${ctaButton(c)}</td></tr>` : ""}`);
}

function compact(c: Ctx): string {
  const { d, accent } = c;
  const name = d.name.trim() ? `<strong style="color:${accent};">${esc(d.name.trim())}</strong>` : "";
  const role = [d.title.trim(), d.company.trim()].filter(Boolean).map(esc).join(", ");
  const first = [name, role].filter(Boolean).join(` <span style="color:${MUTED};">—</span> `);
  const contacts = contactItems(c, MUTED).join(` <span style="color:#d1d5db;">·</span> `);
  const socials = SOCIAL_NETWORKS.map((n) => {
    const url = webUrl(d.socials[n.id] ?? "");
    return url ? `<a href="${esc(url)}" style="color:${accent};text-decoration:none;">${n.label}</a>` : "";
  }).filter(Boolean).join(` <span style="color:#d1d5db;">·</span> `);
  const lines = [first, contacts, socials].filter(Boolean).map((l) => `<div style="font-size:12px;line-height:1.6;">${l}</div>`).join("");
  return table(c.font, `<tr><td>${lines}${ctaButton(c)}</td></tr>`);
}

const LAYOUTS: Record<SignatureLayout, (c: Ctx) => string> = { classic, stacked, banner, compact };

/** True when nothing that shows has been filled in. */
export function isSignatureBuilderEmpty(d: SignatureBuilderData): boolean {
  return ![d.name, d.title, d.company, d.email, d.phone, d.website, d.address, d.photo, d.disclaimer, ...Object.values(d.socials ?? {})]
    .some((v) => (v ?? "").trim());
}

/** The signature as email HTML; "" when nothing is filled in. */
export function buildSignatureHtml(data: SignatureBuilderData): string {
  const d = emptySignatureBuilder(data);
  if (isSignatureBuilderEmpty(d)) return "";
  const c: Ctx = { d, accent: hexColor(d.accent), font: fontStack(d.font) };
  const layout = LAYOUTS[d.layout] ?? classic;
  return `<div>${layout(c)}${disclaimer(c)}</div>`;
}

/** The signature as plain text (clients that take text only, such as the Gmail phone app). */
export function buildSignatureText(data: SignatureBuilderData): string {
  const d = emptySignatureBuilder(data);
  const site = webUrl(d.website);
  const lines = [
    d.name.trim(),
    [d.title.trim(), d.company.trim()].filter(Boolean).join(" | "),
    [d.phone.trim(), emailOk(d.email) ? d.email.trim() : "", site ? shownUrl(site) : ""].filter(Boolean).join(" | "),
    d.address.trim(),
    SOCIAL_NETWORKS.map((n) => {
      const url = webUrl(d.socials[n.id] ?? "");
      return url ? `${n.label}: ${shownUrl(url)}` : "";
    }).filter(Boolean).join(" | "),
    webUrl(d.ctaUrl) && d.ctaLabel.trim() ? `${d.ctaLabel.trim()}: ${webUrl(d.ctaUrl)}` : "",
    d.disclaimer.trim(),
  ];
  return lines.filter(Boolean).join("\n");
}
