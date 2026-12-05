import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { buttonVariants } from "@/components/ui/button";
import { DishImage } from "@/components/ui/dish-image";
import { vnd } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const t = await prisma.mamTemplate.findUnique({ where: { id: (await params).id } });
  return t ? { title: t.name, description: `${t.description ?? t.name}. Giá ${vnd(t.pricePerMam)} một mâm.` } : {};
}

export default async function TemplateDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await prisma.mamTemplate.findUnique({ where: { id }, include: { dishes: { include: { dish: true } } } });
  if (!t) notFound();
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-10 md:grid-cols-2">
      <DishImage src={t.image} alt={t.name} dishes={t.dishes.map((d) => d.dish.name)} className="aspect-square w-full rounded-xl md:sticky md:top-24" />
      <div className="space-y-4">
        <h1 className="font-display text-4xl font-bold">{t.name}</h1>
        <div className="text-2xl font-bold text-brand-700">{vnd(t.pricePerMam)} / mâm</div>
        <p className="text-slate-600">{t.description}</p>
        <div>
          <h2 className="mb-2 font-semibold">Gồm {t.dishes.length} món:</h2>
          <ul className="space-y-2">
            {t.dishes.map(({ dish }) => (
              <li key={dish.id} className="flex items-center gap-3">
                <DishImage src={dish.image} alt={dish.name} className="h-12 w-12 rounded-md text-base" />
                <div>
                  <div className="font-medium">{dish.name}</div>
                  <div className="text-xs text-slate-500">{dish.description}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <Link href={`/dat-co?mau=${t.id}`} className={buttonVariants({ size: "lg" })}>Đặt mâm này</Link>
      </div>
    </div>
  );
}
