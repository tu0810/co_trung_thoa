import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { latestPrices } from "@/lib/cost";
import { vnd } from "@/lib/utils";
import { saveIngredient, deleteIngredient } from "@/app/actions/admin";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";
import { GetForm } from "@/components/get-form";

export default async function IngredientsPage({ searchParams }: { searchParams: Promise<{ loi?: string; q?: string }> }) {
  const { loi, q = "" } = await searchParams;
  const [list, prices] = await Promise.all([
    prisma.ingredient.findMany({ where: q ? { name: { contains: q } } : {}, orderBy: { name: "asc" }, include: { _count: { select: { dishes: true } } } }),
    latestPrices(),
  ]);
  const noPrice = list.filter((i) => !prices.has(i.id)).length;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Nguyên liệu</h1>
      {loi && <p className="rounded bg-brand-50 p-2 text-sm text-brand-700">{loi}</p>}
      <form action={saveIngredient} className="flex flex-wrap gap-2">
        <Input name="name" placeholder="Tên nguyên liệu" required className="max-w-xs" />
        <Input name="unit" placeholder="Đơn vị (kg, con, bó...)" required className="max-w-48" />
        <Button>Thêm</Button>
      </form>
      <GetForm className="flex flex-wrap items-center gap-2">
        <Input name="q" defaultValue={q} placeholder="Tìm nguyên liệu" className="max-w-xs" />
        <Button variant="outline">Tìm</Button>
        <span className="text-sm text-slate-600">{list.length} nguyên liệu{noPrice > 0 && <>, <Link href="/admin/gia" className="text-brand-700 underline">{noPrice} chưa có giá</Link> (tiền hàng sẽ tính thiếu)</>}</span>
      </GetForm>
      <p className="max-w-3xl text-sm text-slate-600">
        <b>Hao hụt</b>: phần bỏ đi khi sơ chế (xương, vỏ, nhặt rau). Ví dụ gà hao 20% thì định mức 1 kg thịt sẽ phải mua 1,25 kg, tiền hàng cũng tính theo đó. Đơn đã chốt giá không đổi.
        <b> Theo dõi tồn</b>: bật cho đồ khô, gia vị để lâu (gạo, mắm, măng khô). Đi chợ sẽ trừ phần còn trong kho. Xem và kiểm kê ở trang <a href="/admin/ton-kho" className="underline">Tồn kho</a>.
      </p>
      <Table>
        <thead><tr><Th>Tên, đơn vị, hao hụt khi sơ chế, theo dõi tồn kho</Th><Th className="text-right">Giá mới nhất</Th><Th>Dùng trong</Th><Th></Th></tr></thead>
        <tbody>
          {list.map((i) => (
            <tr key={i.id}>
              <Td>
                <form action={saveIngredient} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={i.id} />
                  <Input name="name" defaultValue={i.name} required aria-label="Tên" className="w-56" />
                  <Input name="unit" defaultValue={i.unit} required aria-label="Đơn vị" className="w-24" />
                  <label className="flex items-center gap-1 text-sm">Hao hụt <Input name="wastePct" type="number" min={0} max={90} defaultValue={i.wastePct} aria-label={`Phần trăm hao hụt ${i.name}`} className="w-16 text-right" />%</label>
                  <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="trackStock" defaultChecked={i.trackStock} className="accent-leaf-700" /> Theo dõi tồn</label>
                  <Button size="sm" variant="outline">Lưu</Button>
                </form>
              </Td>
              <Td className={`whitespace-nowrap text-right ${prices.has(i.id) ? "" : "text-brand-700"}`}>{prices.has(i.id) ? `${vnd(prices.get(i.id)!)}/${i.unit}` : "Chưa có"}</Td>
              <Td>{i._count.dishes} món</Td>
              <Td>
                <form action={deleteIngredient}>
                  <input type="hidden" name="id" value={i.id} />
                  <Button size="sm" variant="ghost" className="text-brand-600">Xóa</Button>
                </form>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}
