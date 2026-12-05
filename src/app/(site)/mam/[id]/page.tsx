import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { buttonVariants } from "@/components/ui/button";
import { DishImage } from "@/components/ui/dish-image";
import { vnd } from "@/lib/utils";

export default async function TemplateDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await prisma.mamTemplate.findUnique({ where: { id }, include: { dishes: { include: { dish: true } } } });
  if (!t) notFound();
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <DishImage src={t.image} alt={t.name} className="h-80 w-full rounded-xl" />
      <div className="space-y-4">
        <h1 className="text-3xl font-bold">{t.name}</h1>
        <div className="text-2xl font-bold text-red-700">{vnd(t.pricePerMam)} / mâm</div>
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
