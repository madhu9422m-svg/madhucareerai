import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  const appUrl = process.env.APP_URL?.replace(/\/$/, "");
  if (!appUrl) return [];
  return [{ url: appUrl, changeFrequency: "weekly", priority: 1 }, { url: `${appUrl}/login`, changeFrequency: "monthly", priority: 0.5 }];
}
