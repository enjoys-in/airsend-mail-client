import { SiteConfig } from "@/constants/site";

const ORG_ID = `${SiteConfig.url}/#organization`;
const SITE_ID = `${SiteConfig.url}/#website`;
const APP_ID = `${SiteConfig.url}/#software`;

const ENJOYS = {
  "@type": "Organization",
  name: "ENJOYS",
  url: "https://enjoys.in",
} as const;

/**
 * Site-wide structured data (rendered once in the root layout): who publishes the site, the site itself, and the
 * product. Linked by `@id` so search engines treat them as one entity graph instead of three unrelated blobs.
 * Only facts that are true and visible on the site: no ratings, reviews or prices that don't exist.
 */
export const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": ORG_ID,
      name: SiteConfig.name,
      url: SiteConfig.url,
      logo: {
        "@type": "ImageObject",
        url: `${SiteConfig.url}/android-chrome-512x512.png`,
        width: 512,
        height: 512,
      },
      description: SiteConfig.description,
      // Airsend is a product of ENJOYS (enjoys.in).
      parentOrganization: ENJOYS,
      sameAs: [SiteConfig.links.twitter, SiteConfig.links.github],
    },
    {
      "@type": "WebSite",
      "@id": SITE_ID,
      url: SiteConfig.url,
      name: SiteConfig.name,
      alternateName: SiteConfig.ServerName,
      description: SiteConfig.description,
      inLanguage: "en",
      publisher: { "@id": ORG_ID },
    },
    {
      "@type": "SoftwareApplication",
      "@id": APP_ID,
      name: SiteConfig.name,
      url: SiteConfig.url,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: SiteConfig.description,
      // The Free plan on /pricing is the entry offer.
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      author: ENJOYS,
      publisher: { "@id": ORG_ID },
      featureList: [
        "Custom domain email",
        "Disposable mailboxes",
        "Email campaigns",
        "IMAP and SMTP access",
        "CalDAV calendar with RSVP in the inbox",
        "Kanban task and ticket boards",
        "Cloud file storage and sharing",
        "Team chat with channels and direct messages",
        "Video meetings with screen sharing and whiteboard",
        "AI meeting bot with transcripts and action items",
      ].join(", "),
    },
  ],
};

/** FAQPage structured data. Only pass questions that are visibly rendered on the same page. */
export function faqJsonLd(items: ReadonlyArray<{ question: string; answer: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

/** Inline `<script type="application/ld+json">`. `<` is escaped so page text can never close the script tag. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
