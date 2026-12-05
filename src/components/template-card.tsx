import Link from "next/link";
import { DishImage } from "@/components/ui/dish-image";
import { vnd } from "@/lib/utils";

type T = { id: string; name: string; image: string | null; pricePerMam: number; dishes: { dish: { name: string } }[] };

export function TemplateCard({ t }: { t: T }) {
  const names = t.dishes.map((d) => d.dish.name);
  return (
    <Link href={`/mam/${t.id}`} className="group flex flex-col overflow-hidden rounded-xl border bg-white transition-colors hover:border-leaf-600">
      <DishImage src={t.image} alt={t.name} dishes={names} className="h-60 w-full" />
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-semibold group-hover:text-leaf-700">{t.name}</h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">{names.join(", ")}</p>
        <div className="mt-auto flex items-baseline justify-between pt-4">
          <span className="text-xl font-bold text-brand-700">{vnd(t.pricePerMam)}<span className="text-sm font-normal text-slate-500"> / mâm</span></span>
          <span className="text-sm text-slate-500">{names.length} món</span>
        </div>
      </div>
    </Link>
  );
}
