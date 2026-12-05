import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.NEXTAUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return { rules: { userAgent: "*", disallow: ["/admin", "/bao-gia", "/dat-co/thanh-cong"] }, sitemap: `${base}/sitemap.xml` };
}
