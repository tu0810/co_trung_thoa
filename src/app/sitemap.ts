import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { services } from "@/config/services";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXTAUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const mam = await prisma.mamTemplate.findMany({ where: { active: true }, select: { id: true } });
  return ["", "/mam", "/mon", "/dat-co", ...services.map((s) => `/dich-vu/${s.slug}`), ...mam.map((m) => `/mam/${m.id}`)].map((p) => ({ url: base + p }));
}
