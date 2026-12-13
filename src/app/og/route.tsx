import { ImageResponse } from "next/og";
import { SiteConfig } from "@/constants/site";
import { PAGES, type PageKey } from "@/lib/meta/pages";
import { OG_SIZE } from "@/lib/meta/MetaTags";

/**
 * Social preview card (1200x630 PNG): the og:image / twitter:image for Facebook, LinkedIn, WhatsApp, Telegram, Discord,
 * Slack, iMessage and X.
 *
 *   /og                     the homepage card
 *   /og?page=pricing        the card for a page registered in lib/meta/pages.ts
 *
 * The text comes from that registry by key, never from the query string, so the endpoint can't be used to mint
 * "official" looking cards with arbitrary wording. Unknown keys fall back to the homepage card rather than 404, because
 * a crawler that gets an error caches "no image".
 */

const BRAND = "#5a61ff";
const PRODUCTS = ["Mail", "Calendar", "Tasks", "Files", "Chat", "Meet"];

/** The card already shows the brand, so drop it from the headline: "Airsend – X" and "X | Airsend" become "X". */
function cardTitle(title: string) {
  return title
    .replace(/^Airsend\s*[–—-]\s*/i, "")
    .replace(/\s*[|–—-]\s*Airsend(\s+Docs)?$/i, "")
    .trim();
}

function titleSize(text: string) {
  if (text.length <= 26) return 88;
  if (text.length <= 44) return 74;
  if (text.length <= 64) return 62;
  return 52;
}

export async function GET(request: Request) {
  const requested = new URL(request.url).searchParams.get("page") ?? "home";
  const key: PageKey = Object.prototype.hasOwnProperty.call(PAGES, requested) ? (requested as PageKey) : "home";
  const page: { title: string; description: string; label?: string } = PAGES[key];

  const title = cardTitle(page.title);
  const host = new URL(SiteConfig.url).host;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          color: "#f4f4f8",
          backgroundColor: "#0c0e12",
          backgroundImage:
            "radial-gradient(circle at 88% 8%, rgba(90,97,255,0.55) 0%, rgba(90,97,255,0) 46%), radial-gradient(circle at 4% 100%, rgba(168,85,247,0.32) 0%, rgba(168,85,247,0) 42%)",
        }}
      >
        {/* Brand row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 18,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundImage: `linear-gradient(135deg, ${BRAND}, #8b5cf6)`,
              }}
            >
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m22 2-7 20-4-9-9-4Z" />
                <path d="M22 2 11 13" />
              </svg>
            </div>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 700, marginLeft: 20, letterSpacing: -0.5 }}>{SiteConfig.name}</div>
          </div>
          {page.label ? (
            <div
              style={{
                display: "flex",
                fontSize: 24,
                color: "#c7c9ff",
                padding: "8px 22px",
                borderRadius: 999,
                border: "1px solid rgba(199,201,255,0.35)",
                backgroundColor: "rgba(90,97,255,0.14)",
              }}
            >
              {page.label}
            </div>
          ) : null}
        </div>

        {/* Headline + description */}
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: titleSize(title), fontWeight: 800, lineHeight: 1.08, letterSpacing: -2 }}>{title}</div>
          <div style={{ display: "flex", fontSize: 30, lineHeight: 1.4, color: "#a8abc0", marginTop: 26, maxWidth: 1000 }}>
            {page.description}
          </div>
        </div>

        {/* Footer: the product suite + domain */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex" }}>
            {PRODUCTS.map((name) => (
              <div
                key={name}
                style={{
                  display: "flex",
                  fontSize: 24,
                  color: "#e4e5f2",
                  padding: "8px 20px",
                  marginRight: 12,
                  borderRadius: 999,
                  backgroundColor: "rgba(255,255,255,0.08)",
                }}
              >
                {name}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", fontSize: 28, color: "#8a8da6" }}>{host}</div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      headers: {
        // The page URL carries ?v=<OG_VERSION>, so a redesign gets a fresh URL. A day in browsers, a week at the CDN.
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
      },
    },
  );
}
