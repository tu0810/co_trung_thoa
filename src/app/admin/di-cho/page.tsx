import Link from "next/link";
import { shoppingList } from "@/lib/cost";
import { addDays, fmtDate, num, toDay, todayStr, vnd } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";
import { PrintButton } from "@/components/print-button";
import { StatusBadge } from "@/components/status-badge";

export default async function ShoppingPage({ searchParams }: { searchParams: Promise<{ ngay?: string; bg?: string }> }) {
  const { ngay = todayStr(), bg = "" } = await searchParams;
  const statuses = bg ? ["DA_COC", "HOAN_THANH", "BAO_GIA"] : ["DA_COC", "HOAN_THANH"];
  const { orders, items, total } = await shoppingList(toDay(ngay), statuses);
  const mam = orders.reduce((s, o) => s + o.mamCount, 0);
  const q = (d: string) => `?ngay=${d}${bg ? "&bg=1" : ""}`;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Danh sách đi chợ · {fmtDate(toDay(ngay))}</h1>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href={q(addDays(ngay, -1))} className={buttonVariants({ variant: "outline", size: "sm" })}>← Hôm trước</Link>
        <form className="flex items-center gap-2">
          <Input type="date" name="ngay" defaultValue={ngay} className="w-44" />
          <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="bg" value="1" defaultChecked={!!bg} /> Gồm cả đơn báo giá</label>
          <Button size="sm" variant="outline">Xem</Button>
        </form>
        <Link href={q(addDays(ngay, 1))} className={buttonVariants({ variant: "outline", size: "sm" })}>Hôm sau →</Link>
        <PrintButton />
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
              <tr><Th>#</Th><Th>Nguyên liệu</Th><Th className="text-right">Số lượng cần mua</Th><Th>Đơn vị</Th><Th className="text-right">Giá mới nhất</Th><Th className="text-right">Thành tiền</Th><Th className="print:table-cell hidden">✓</Th></tr>
            </thead>
            <tbody>
              {items.map((i, idx) => (
                <tr key={i.name}>
                  <Td>{idx + 1}</Td>
                  <Td className="font-medium">{i.name}</Td>
                  <Td className="text-right font-semibold">{num(i.qty)}</Td>
                  <Td>{i.unit}</Td>
                  <Td className="text-right">{i.price ? vnd(i.price) : <span className="text-brand-600">chưa có giá</span>}</Td>
                  <Td className="text-right">{vnd(i.total)}</Td>
                  <Td className="print:table-cell hidden">☐</Td>
                </tr>
              ))}
              <tr>
                <Td colSpan={5} className="text-right font-semibold">Tổng tiền hàng ước tính</Td>
                <Td className="text-right text-lg font-bold text-amber-700">{vnd(total)}</Td>
              </tr>
            </tbody>
          </Table>
          <p className="text-xs text-slate-500">Số lượng = Σ (định mức món cho 1 mâm × số mâm) cộng gộp các đơn trong ngày. Giá theo bảng giá nguyên liệu mới nhất.</p>
        </>
      )}
    </div>
  );
}
