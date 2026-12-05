import Link from "next/link";
import { Card } from "@/components/ui/card";
import { DishImage } from "@/components/ui/dish-image";
import { vnd } from "@/lib/utils";

type T = { id: string; name: string; image: string | null; pricePerMam: number; description: string | null; dishes: { dish: { name: string } }[] };

export function TemplateCard({ t }: { t: T }) {
  return (
    <Link href={`/mam/${t.id}`}>
      <Card className="overflow-hidden transition hover:shadow-md">
        <DishImage src={t.image} alt={t.name} className="h-44 w-full" />
        <div className="p-4">
          <div className="font-semibold">{t.name}</div>
          <div className="text-lg font-bold text-red-700">{vnd(t.pricePerMam)} / mâm</div>
          <p className="mt-1 line-clamp-2 text-sm text-slate-500">{t.dishes.map((d) => d.dish.name).join(" · ")}</p>
        </div>
      </Card>
    </Link>
  );
}
