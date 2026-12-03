import type { MetadataRoute } from "next";

const ROUTES = [
  "",
  "/services",
  "/pricing",
  "/cities",
  "/safety",
  "/drive",
  "/features",
  "/about",
  "/faq",
  "/contact",
  "/legal/terms",
  "/legal/privacy",
  "/legal/refund",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://rido.app";
  return ROUTES.map((route) => ({
    url: `${base}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : 0.7,
  }));
}
