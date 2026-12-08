import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { stockBefore } from "@/lib/stock";
import { latestPrices } from "@/lib/cost";
import { countStock } from "@/app/actions/costs";
import { addDays, fmtDate, qtyStr, todayStr, vnd } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";

export default async function StockPage() {
  const today = todayStr();
  // Tồn tính đến hết hôm nay (đã gồm hàng nhập và cỗ của hôm nay)
  const [stock, ings, prices] = await Promise.all([
    stockBefore(addDays(today, 1)),
    prisma.ingredient.findMany({ where: { trackStock: true }, orderBy: { name: "asc" } }),
    latestPrices(),
  ]);
  const value = ings.reduce((s, i) => s + Math.max(0, stock.get(i.id)?.qty ?? 0) * (prices.get(i.id) ?? 0), 0);

  return (
    <div className="max-w-5xl space-y-5">
      <h1 className="text-2xl font-bold">Tồn kho</h1>
      <p className="max-w-3xl text-sm text-slate-600">
        Tồn = số kiểm kê gần nhất + hàng nhập sau đó − lượng dùng cho các cỗ đã cọc, hoàn thành sau đó − đồ thêm tay ở danh sách đi chợ. Thỉnh thoảng đếm lại kho và ghi số thực ở cột Kiểm kho để sửa lệch.
        Chọn nguyên liệu cần theo dõi ở trang <Link href="/admin/nguyen-lieu" className="underline">Nguyên liệu</Link>.
      </p>
      {ings.length === 0 ? (
        <p className="rounded-lg bg-leaf-50 p-4 text-sm">Chưa có nguyên liệu nào bật &quot;Theo dõi tồn&quot;. Vào trang Nguyên liệu, tích ô đó cho đồ khô, gia vị để lâu.</p>
      ) : (
        <>
          <p className="text-sm">Giá trị hàng tồn ước tính <b>{vnd(value)}</b></p>
          <Table>
            <thead><tr><Th>Nguyên liệu</Th><Th className="text-right">Tồn hiện tại</Th><Th>Kiểm gần nhất</Th><Th className="text-right">Giá trị</Th><Th>Kiểm kho hôm nay (số thực còn)</Th></tr></thead>
            <tbody>
              {ings.map((i) => {
                const s = stock.get(i.id);
                const q = s?.qty ?? 0;
                return (
                  <tr key={i.id}>
                    <Td className="font-medium">{i.name}</Td>
                    <Td className={`whitespace-nowrap text-right font-semibold ${q < 0 ? "text-brand-700" : ""}`}>{qtyStr(q)} {i.unit}</Td>
                    <Td className="whitespace-nowrap text-slate-600">{s?.lastCount ? `${fmtDate(s.lastCount.date)}: ${qtyStr(s.lastCount.quantity)} ${i.unit}` : "Chưa kiểm"}</Td>
                    <Td className="whitespace-nowrap text-right">{vnd(Math.max(0, q) * (prices.get(i.id) ?? 0))}</Td>
                    <Td>
                      <form key={s?.lastCount?.date.getTime() ?? 0} action={countStock} className="flex gap-2">
                        <input type="hidden" name="ingredientId" value={i.id} />
                        <input type="hidden" name="date" value={today} />
                        <Input name="quantity" inputMode="decimal" placeholder={qtyStr(Math.max(0, q))} aria-label={`Số ${i.name} thực còn`} className="w-24 text-right" required />
                        <Button size="sm" variant="outline">Lưu</Button>
                      </form>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          <p className="text-xs text-slate-500">Tồn âm nghĩa là đã dùng nhiều hơn số đã nhập: có thể thiếu phiếu nhập hoặc chưa kiểm kho lần đầu.</p>
        </>
      )}
    </div>
  );
}
