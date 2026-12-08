import { prisma } from "@/lib/prisma";
import { costCalculator } from "@/lib/cost";
import { OrderForm } from "@/components/order-form";

export default async function NewOrder({ searchParams }: { searchParams: Promise<{ ngay?: string; loi?: string }> }) {
  const { ngay = "", loi } = await searchParams;
  const [templates, dishes, calc] = await Promise.all([
    prisma.mamTemplate.findMany({ include: { dishes: true }, orderBy: { pricePerMam: "asc" } }),
    prisma.dish.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
    costCalculator(),
  ]);
  return (
    <div className="max-w-5xl space-y-5">
      <h1 className="text-2xl font-bold">Tạo đơn</h1>
      {loi && <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-700">{loi}</p>}
      <OrderForm
        date={ngay}
        templates={templates.map((t) => ({ id: t.id, name: t.name, pricePerMam: t.pricePerMam, dishIds: t.dishes.map((d) => d.dishId) }))}
        dishes={dishes.map((d) => ({ id: d.id, name: d.name, category: d.category, cost: calc.perDish.get(d.id) ?? 0 }))}
      />
    </div>
  );
}
