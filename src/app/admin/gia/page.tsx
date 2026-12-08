import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { setManualPrice } from "@/app/actions/purchases";
import { fmtDate, vnd } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { MoneyInput } from "@/components/ui/money-input";
import { Table, Td, Th } from "@/components/ui/table";
import { GetForm } from "@/components/get-form";

/** Bảng giá: mỗi nguyên liệu một dòng, giá mới nhất lấy từ phiếu nhập (hoặc giá sửa tay) */
export default async function PricesPage({ searchParams }: { searchParams: Promise<{ q?: string; loi?: string }> }) {
  const { q = "", loi } = await searchParams;
  const [ingredients, prices] = await Promise.all([
    prisma.ingredient.findMany({ orderBy: { name: "asc" } }),
    prisma.ingredientPrice.findMany({ orderBy: { date: "asc" } }),
  ]);
  // Hai lần giá gần nhất của từng nguyên liệu để thấy giá lên hay xuống
  const hist = new Map<string, { price: number; date: Date; source: string }[]>();
  for (const p of prices) hist.set(p.ingredientId, [...(hist.get(p.ingredientId) ?? []).slice(-1), p]);
  const key = q.trim().toLowerCase();
  const rows = ingredients.filter((i) => !key || i.name.toLowerCase().includes(key));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Bảng giá nguyên liệu</h1>
        <Link href="/admin/nhap/moi" className={buttonVariants()}>Tạo phiếu nhập</Link>
      </div>
      <p className="max-w-2xl text-sm text-slate-600">
        Giá tự cập nhật mỗi khi bạn lưu phiếu nhập. Chỉ sửa tay khi không mua mà vẫn muốn báo giá theo giá chợ mới; giá sửa tay tính cho hôm nay. Đơn đã chốt giá vốn không bị ảnh hưởng.
      </p>
      {loi && <p className="rounded bg-brand-50 p-2 text-sm text-brand-800">{loi}</p>}
      <GetForm className="flex gap-2">
        <Input name="q" defaultValue={q} placeholder="Tìm nguyên liệu" className="max-w-xs" />
        <Button variant="outline">Tìm</Button>
      </GetForm>
      <Table>
        <thead><tr><Th>Nguyên liệu</Th><Th>Đơn vị</Th><Th className="text-right">Giá mới nhất</Th><Th>Cập nhật</Th><Th className="text-right">So lần trước</Th><Th>Sửa giá hôm nay</Th></tr></thead>
        <tbody>
          {rows.map((i) => {
            const h = hist.get(i.id) ?? [];
            const cur = h.at(-1);
            const diff = cur && h.length > 1 ? cur.price - h[0].price : null;
            return (
              <tr key={i.id}>
                <Td className="font-medium">{i.name}</Td>
                <Td>{i.unit}</Td>
                <Td className="whitespace-nowrap text-right font-semibold">{cur ? vnd(cur.price) : <span className="font-normal text-brand-700">chưa có giá</span>}</Td>
                <Td className="whitespace-nowrap text-slate-600">{cur ? `${fmtDate(cur.date)} · ${cur.source === "NHAP" ? "phiếu nhập" : "sửa tay"}` : ""}</Td>
                <Td className={`whitespace-nowrap text-right ${diff == null || diff === 0 ? "text-slate-400" : diff > 0 ? "text-brand-700" : "text-leaf-700"}`}>
                  {diff == null ? "" : (diff > 0 ? "+" : "") + vnd(diff)}
                </Td>
                <Td>
                  <form action={setManualPrice} className="flex gap-2">
                    <input type="hidden" name="ingredientId" value={i.id} />
                    <MoneyInput name="price" aria-label={`Giá mới ${i.name}`} className="w-32" />
                    <Button size="sm" variant="outline">Lưu</Button>
                  </form>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </div>
  );
}
