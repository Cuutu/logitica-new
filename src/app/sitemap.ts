import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/landing";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const now = new Date();

  const paths = [
    "",
    "/contacto",
    "/privacidad",
    "/terminos",
    "/tiendanube",
    "/mercado-libre-flex",
    "/software-de-reparto",
    "/ayuda",
  ];

  return paths.map((path) => ({
    url: `${base}${path}`,
    lastModified: now,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : 0.7,
  }));
}
