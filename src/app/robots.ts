import type { MetadataRoute } from "next";
import { SiteConfig } from "@/constants/site";

/**
 * Everything public stays crawlable (including /og, which social crawlers fetch for link previews). Only the signed-in
 * app, the admin panel, API routes and token links are off limits.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/h-panel", "/v2/", "/u/", "/guest-call/", "/invite/", "/maintainance"],
      },
    ],
    sitemap: `${SiteConfig.url}/sitemap.xml`,
    host: SiteConfig.url,
  };
}
