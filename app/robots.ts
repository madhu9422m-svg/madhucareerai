import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  const appUrl = process.env.APP_URL?.replace(/\/$/, "");
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/dashboard/", "/admin/", "/api/"] }], ...(appUrl ? { sitemap: `${appUrl}/sitemap.xml` } : {}) };
}
