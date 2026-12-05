import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { services } from "@/config/services";
import { site } from "@/config/site";
import { buttonVariants } from "@/components/ui/button";
import { ContactButtons } from "@/components/contact";
import { TemplateCard } from "@/components/template-card";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const s = services.find((x) => x.slug === slug);
  return s ? { title: `${s.title} ở ${site.areas[0]}`, description: s.description, alternates: { canonical: `/dich-vu/${slug}` } } : {};
}

export default async function ServicePage({ params }: P) {
  const { slug } = await params;
  const s = services.find((x) => x.slug === slug);
  if (!s) notFound();
  const all = await prisma.mamTemplate.findMany({ where: { active: true }, include: { dishes: { include: { dish: true } } }, orderBy: { pricePerMam: "asc" } });
  // Mâm hợp với loại cỗ này lên đầu
  const fits = (t: { name: string }) => Number(t.name.toLowerCase().includes(s.keyword));
  const templates = [...all].sort((a, b) => fits(b) - fits(a));
  const lower = s.name.toLowerCase();
  return (
    <>
      <section className="bg-leaf-800 text-white">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h1 className="font-display text-4xl font-bold md:text-5xl">{s.title}</h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-leaf-100">{s.intro}</p>
          <Link href={templates[0] ? `/dat-co?mau=${templates[0].id}` : "/dat-co"} className={buttonVariants({ size: "lg", className: "mt-6" })}>Đặt {lower}</Link>
        </div>
      </section>
      <div className="mx-auto max-w-6xl space-y-14 px-4 pt-12">
        <section>
          <h2 className="mb-6 font-display text-3xl font-bold">Chọn mâm</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{templates.map((t) => <TemplateCard key={t.id} t={t} />)}</div>
        </section>
        <section>
          <h2 className="mb-6 font-display text-3xl font-bold">Lưu ý khi đặt {lower}</h2>
          <dl className="grid gap-6 md:grid-cols-3">
            {s.tips.map(([t, d]) => (
              <div key={t} className="border-t-2 border-leaf-700 pt-4"><dt className="font-semibold">{t}</dt><dd className="mt-1 text-sm leading-relaxed text-slate-600">{d}</dd></div>
            ))}
          </dl>
        </section>
        <ContactButtons />
      </div>
    </>
  );
}
