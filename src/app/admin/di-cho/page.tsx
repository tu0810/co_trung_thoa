import Link from "next/link";
import { shoppingList } from "@/lib/cost";
import { boughtOn } from "@/lib/purchases";
import { stockBefore } from "@/lib/stock";
import { addDays, fmtDate, num, toDay, todayStr, vnd } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";
import { PrintButton } from "@/components/print-button";
import { StatusBadge } from "@/components/status-badge";
import { GetForm } from "@/components/get-form";

export default async function ShoppingPage({ searchParams }: { searchParams: Promise<{ ngay?: string; bg?: string }> }) {
  const { ngay = todayStr(), bg = "" } = await searchParams;
  const statuses = bg ? ["DA_COC", "HOAN_THANH", "BAO_GIA", "MOI"] : ["DA_COC", "HOAN_THANH"];
  const [{ orders, items, total }, bought, stock] = await Promise.all([shoppingList(toDay(ngay), statuses), boughtOn(ngay), stockBefore(ngay)]);
  // Còn thiếu = cần − đã nhập trong ngày − tồn kho (chỉ với đồ có theo dõi tồn)
  const missing = (id: string, need: number) => need - (bought.get(id) ?? 0) - Math.max(0, stock.get(id)?.qty ?? 0);
  const missingCount = items.filter((i) => missing(i.id, i.qty) > 0.0001).length;
  const mam = orders.reduce((s, o) => s + o.mamCount, 0);
  const q = (d: string) => `?ngay=${d}${bg ? "&bg=1" : ""}`;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Danh sách đi chợ · {fmtDate(toDay(ngay))}</h1>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href={q(addDays(ngay, -1))} className={buttonVariants({ variant: "outline", size: "sm" })}>← Hôm trước</Link>
        <GetForm className="flex items-center gap-2">
          <Input type="date" name="ngay" defaultValue={ngay} className="w-44" />
          <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="bg" value="1" defaultChecked={!!bg} /> Gồm cả đơn báo giá</label>
          <Button size="sm" variant="outline">Xem</Button>
        </GetForm>
        <Link href={q(addDays(ngay, 1))} className={buttonVariants({ variant: "outline", size: "sm" })}>Hôm sau →</Link>
        <PrintButton />
        <Link href={`/admin/phieu-bep?ngay=${ngay}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Phiếu bếp, giao</Link>
        {orders.length > 0 && missingCount > 0 && <Link href={`/admin/nhap/moi?ngay=${ngay}&dicho=1`} className={buttonVariants({ size: "sm" })}>Tạo phiếu nhập {missingCount} món còn thiếu</Link>}
      </div>

      {orders.length === 0 ? (
        <p className="text-slate-500">Không có đơn nào trong ngày này.</p>
      ) : (
        <>
          <Card className="p-4 text-sm">
            <div className="mb-2 font-semibold">{orders.length} đơn · {mam} mâm</div>
            <ul className="space-y-1">
              {orders.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/don/${o.id}`} className="font-medium text-brand-700 underline">{o.customerName}</Link>
                  <span>{o.mamCount} mâm · {o.location} · {o.dishes.map((d) => d.dish.name).join(", ")}</span>
                  <StatusBadge s={o.status} />
                </li>
              ))}
            </ul>
          </Card>
          <Table>
            <thead>
              <tr><Th>#</Th><Th>Nguyên liệu</Th><Th className="text-right">Cần</Th><Th className="text-right print:hidden">Tồn kho</Th><Th className="text-right print:hidden">Đã nhập</Th><Th className="text-right">Còn thiếu</Th><Th>Đơn vị</Th><Th className="text-right">Giá mới nhất</Th><Th className="text-right">Thành tiền</Th><Th className="print:table-cell hidden">✓</Th></tr>
            </thead>
            <tbody>
              {items.map((i, idx) => (
                <tr key={i.name}>
                  <Td>{idx + 1}</Td>
                  <Td className="font-medium">{i.name}</Td>
                  <Td className="text-right">{num(i.qty)}</Td>
                  <Td className="text-right text-slate-600 print:hidden">{stock.has(i.id) ? num(stock.get(i.id)!.qty) : ""}</Td>
                  <Td className="text-right text-leaf-700 print:hidden">{bought.get(i.id) ? num(bought.get(i.id)!) : ""}</Td>
                  <Td className="text-right font-semibold">{missing(i.id, i.qty) > 0.0001 ? num(missing(i.id, i.qty)) : "✓"}</Td>
                  <Td>{i.unit}</Td>
                  <Td className="text-right">{i.price ? vnd(i.price) : <span className="text-brand-600">chưa có giá</span>}</Td>
                  <Td className="text-right">{vnd(i.total)}</Td>
                  <Td className="print:table-cell hidden">☐</Td>
                </tr>
              ))}
              <tr>
                <Td colSpan={8} className="text-right font-semibold print:hidden">Tổng tiền hàng ước tính</Td><Td colSpan={6} className="hidden text-right font-semibold print:table-cell">Tổng tiền hàng ước tính</Td>
                <Td className="text-right text-lg font-bold text-amber-700">{vnd(total)}</Td>
              </tr>
            </tbody>
          </Table>
          <p className="text-xs text-slate-500">Cần = Σ (định mức món cho 1 mâm × số mâm) các đơn trong ngày. Đã cộng phần hao hụt sơ chế. Tồn kho chỉ tính đồ có bật theo dõi tồn. Đã nhập = số lượng trên phiếu nhập cùng ngày. Giá theo lần nhập gần nhất.</p>
        </>
      )}
    </div>
  );
}
