import type { MetadataRoute } from "next";
import { SiteConfig } from "@/constants/site";
import { PAGE_LIST } from "@/lib/meta/pages";

/** Every page registered in lib/meta/pages.ts. Add a page there and it shows up here, in its metadata and its social card. */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return PAGE_LIST.map(([, page]) => ({
    url: new URL(page.path, SiteConfig.url).toString(),
    lastModified,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
}
