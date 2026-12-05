import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { costCalculator } from "@/lib/cost";
import { vnd } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";
import { DishImage } from "@/components/ui/dish-image";

export default async function AdminTemplates() {
  const [list, calc] = await Promise.all([
    prisma.mamTemplate.findMany({ include: { dishes: true }, orderBy: { pricePerMam: "asc" } }),
    costCalculator(),
  ]);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Mâm mẫu</h1>
        <Link href="/admin/mam/moi" className={buttonVariants()}>+ Thêm mâm</Link>
      </div>
      <Table>
        <thead><tr><Th></Th><Th>Tên</Th><Th>Số món</Th><Th className="text-right">Giá bán / mâm</Th><Th className="text-right">Tiền hàng / mâm</Th><Th className="text-right">Lãi gộp / mâm</Th><Th>Hiển thị</Th><Th></Th></tr></thead>
        <tbody>
          {list.map((t) => {
            const c = calc.perMam(t.dishes.map((d) => d.dishId));
            return (
              <tr key={t.id}>
                <Td><DishImage src={t.image} alt={t.name} className="h-10 w-10 rounded text-sm" /></Td>
                <Td className="font-medium">{t.name}</Td>
                <Td>{t.dishes.length}</Td>
                <Td className="text-right">{vnd(t.pricePerMam)}</Td>
                <Td className="text-right">{vnd(c)}</Td>
                <Td className="text-right font-medium text-green-700">{vnd(t.pricePerMam - c)}</Td>
                <Td>{t.active ? "Có" : "Ẩn"}</Td>
                <Td><Link href={`/admin/mam/${t.id}`} className="text-brand-700 underline">Sửa</Link></Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </div>
  );
}
