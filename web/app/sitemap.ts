import type { MetadataRoute } from "next";
import { serverApi } from "@/lib/server-api";
import { siteUrl, supportPhone } from "@/lib/site";

// Build paytida backend boʻlmasligi mumkin — soʻrovda yasaladi, roʻyxat bir soat keshlanadi.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, slugs] = await Promise.all([serverApi.categories(), serverApi.productSlugs()]);
  return [
    // Telefon berilmagan boʻlsa "Aloqa" sahifasi 404 beradi.
    ...["/", "/catalog", "/delivery", "/privacy", ...(supportPhone ? ["/contacts"] : [])].map((path) => ({ url: `${siteUrl}${path}` })),
    ...categories.map((category) => ({ url: `${siteUrl}/catalog?category=${category.slug}` })),
    ...slugs.map((slug) => ({ url: `${siteUrl}/p/${slug}` })),
  ];
}
