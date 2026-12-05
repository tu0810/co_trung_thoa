import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { costCalculator } from "@/lib/cost";
import { vnd } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";
import { DishImage } from "@/components/ui/dish-image";

export default async function AdminDishes({ searchParams }: { searchParams: Promise<{ loi?: string }> }) {
  const { loi } = await searchParams;
  const [dishes, calc] = await Promise.all([
    prisma.dish.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }], include: { _count: { select: { ingredients: true } } } }),
    costCalculator(),
  ]);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Món ăn</h1>
        <Link href="/admin/mon/moi" className={buttonVariants()}>+ Thêm món</Link>
      </div>
      {loi && <p className="rounded bg-brand-50 p-2 text-sm text-brand-700">{loi}</p>}
      <Table>
        <thead><tr><Th></Th><Th>Món</Th><Th>Nhóm</Th><Th>Định mức</Th><Th className="text-right">Giá bán / mâm</Th><Th className="text-right">Tiền hàng / mâm</Th><Th></Th></tr></thead>
        <tbody>
          {dishes.map((d) => {
            const c = calc.perDish.get(d.id) ?? 0;
            return (
              <tr key={d.id}>
                <Td><DishImage src={d.image} alt={d.name} className="h-10 w-10 rounded text-sm" /></Td>
                <Td className="font-medium">{d.name}</Td>
                <Td>{d.category}</Td>
                <Td>{d._count.ingredients} NL</Td>
                <Td className="text-right">{vnd(d.price)}</Td>
                <Td className={`text-right ${c > d.price ? "text-brand-600" : ""}`}>{vnd(c)}</Td>
                <Td><Link href={`/admin/mon/${d.id}`} className="text-brand-700 underline">Sửa</Link></Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </div>
  );
}
