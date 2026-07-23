import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/landing";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/chofer",
          "/cliente",
          "/superadmin",
          "/api/",
          "/print/",
          "/login",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
